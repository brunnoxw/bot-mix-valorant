"use client";

import { useId } from "react";
import { Area, AreaChart, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { cn } from "@/lib/utils";

type IconType = React.ComponentType<{ className?: string }>;
export type Tone = "primary" | "amber" | "destructive" | "muted" | "sky";

export const TONES: Record<Tone, string> = {
  primary: "bg-primary/10 text-primary ring-primary/15",
  amber: "bg-amber-400/10 text-amber-400 ring-amber-400/15",
  destructive: "bg-destructive/10 text-destructive ring-destructive/15",
  muted: "bg-muted/60 text-muted-foreground ring-border/40",
  sky: "bg-sky-400/10 text-sky-300 ring-sky-400/15",
};

export function IconPill({ icon: Icon, tone = "primary", size = "md", className }: { icon: IconType; tone?: Tone; size?: "sm" | "md" | "lg"; className?: string }) {
  const s = { sm: "size-8 rounded-lg [&>svg]:size-4", md: "size-9 rounded-xl [&>svg]:size-4", lg: "size-11 rounded-xl [&>svg]:size-5" }[size];
  return (
    <span className={cn("flex shrink-0 items-center justify-center ring-1", s, TONES[tone], className)}>
      <Icon />
    </span>
  );
}

export function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cn("px-0.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase", className)}>{children}</h2>;
}

export function Section({ label, action, children, className }: { label?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-3", className)}>
      {(label || action) && (
        <div className="flex items-center justify-between gap-2">
          {label && <SectionLabel>{label}</SectionLabel>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function GlassPanel({
  title,
  description,
  icon,
  tone = "primary",
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: IconType;
  tone?: Tone;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 border-b border-border/40 p-5">
          <div className="flex min-w-0 items-center gap-3">
            {icon && <IconPill icon={icon} tone={tone} />}
            <div className="min-w-0">
              {title && <h3 className="pt-0.5 text-2xl font-display uppercase leading-none tracking-wide">{title}</h3>}
              {description && <div className="text-xs leading-relaxed text-muted-foreground/70">{description}</div>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function SettingRow({ label, description, children, htmlFor, className }: { label: React.ReactNode; description?: React.ReactNode; children: React.ReactNode; htmlFor?: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-4 rounded-xl border border-border/40 bg-background/40 p-4 transition-colors hover:border-border/60", className)}>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        {description && <p className="text-sm leading-relaxed text-muted-foreground/60">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function StatusPill({ active, activeLabel = "Ativo", inactiveLabel = "Inativo", className }: { active?: boolean; activeLabel?: string; inactiveLabel?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
        active ? "border-primary/20 bg-primary/10 text-primary" : "border-border/30 bg-muted/40 text-muted-foreground",
        className
      )}
    >
      <span className={cn("size-1.5 rounded-full", active ? "animate-pulse bg-primary" : "bg-muted-foreground/40")} />
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}

export function LiveDot({ label = "Ao vivo", tone = "primary" }: { label?: string; tone?: "primary" | "amber" }) {
  const amber = tone === "amber";
  return (
    <span className={cn("inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-medium", amber ? "border-amber-400/25 bg-amber-400/10 text-amber-400" : "border-primary/20 bg-primary/10 text-primary")}>
      <span className="relative flex size-2">
        {!amber && <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />}
        <span className={cn("relative inline-flex size-2 rounded-full", amber ? "bg-amber-400" : "bg-primary")} />
      </span>
      {label}
    </span>
  );
}

export function Sparkline({ values }: { values: number[] }) {
  const id = useId().replace(/:/g, "");
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div className="pointer-events-none -mx-4 mt-2 -mb-4 h-10">
      <ChartContainer config={{ v: { label: "Valor", color: "var(--chart-1)" } }} className="aspect-auto h-full w-full">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-v)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--color-v)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Area type="monotone" dataKey="v" stroke="var(--color-v)" strokeWidth={2} fill={`url(#spark-${id})`} isAnimationActive={false} />
        </AreaChart>
      </ChartContainer>
    </div>
  );
}

export function Kpi({
  icon,
  label,
  value,
  sub,
  subTone = "muted",
  tone = "primary",
  series,
  loading,
}: {
  icon: IconType;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  subTone?: "primary" | "destructive" | "muted" | "amber";
  tone?: Tone;
  series?: number[];
  loading?: boolean;
}) {
  return (
    <div className="group relative min-w-0 overflow-hidden rounded-2xl border border-border/50 bg-card/40 p-3.5 backdrop-blur-sm sm:p-4 transition-colors hover:border-primary/25">
      <div className="pointer-events-none absolute -top-6 -right-6 size-20 rounded-full bg-primary/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{label}</span>
        <IconPill icon={icon} tone={tone} size="sm" />
      </div>
      {loading ? (
        <div className="mt-2 h-8 w-24 animate-pulse rounded-lg bg-muted/50" />
      ) : (
        <div className="mt-1.5 truncate font-display text-4xl leading-none tabular-nums sm:text-[2.6rem]">{value}</div>
      )}
      {sub && !loading && (
        <div
          className={cn(
            "mt-0.5 truncate text-xs",
            subTone === "primary" && "text-primary",
            subTone === "destructive" && "text-destructive",
            subTone === "amber" && "text-amber-400",
            subTone === "muted" && "text-muted-foreground/70"
          )}
        >
          {sub}
        </div>
      )}
      {!loading && series && series.length >= 2 && <Sparkline values={series} />}
    </div>
  );
}

export function AmbientGlow() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="bg-lines absolute inset-0 opacity-60" />
      <div className="absolute top-[-15%] right-[5%] size-[480px] rounded-full bg-primary/[0.05] blur-[160px]" />
      <div className="absolute bottom-[-20%] left-[20%] size-[420px] rounded-full bg-primary/[0.03] blur-[160px]" />
    </div>
  );
}
