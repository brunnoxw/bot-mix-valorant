import { Kpi } from "./kit";

export function StatCard({
  icon,
  label,
  value,
  hint,
  tone = "default",
  loading,
  series,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "default" | "ok" | "warn" | "bad";
  loading?: boolean;
  series?: number[];
}) {
  const map = { ok: "primary", warn: "amber", bad: "destructive", default: "muted" } as const;
  const sub = { ok: "primary", warn: "amber", bad: "destructive", default: "muted" } as const;
  return <Kpi icon={icon} label={label} value={value} sub={hint} tone={map[tone]} subTone={tone === "default" ? "muted" : sub[tone]} loading={loading} series={series} />;
}
