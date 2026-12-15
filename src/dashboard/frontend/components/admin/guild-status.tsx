import { CircleCheck, CircleDashed, CirclePause, CircleX } from "lucide-react";
import type { GuildStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STATUS: Record<GuildStatus, { label: string; icon: React.ComponentType<{ className?: string }>; cls: string }> = {
  ativo: { label: "Ativo", icon: CircleCheck, cls: "border-primary/40 bg-primary/10 text-primary" },
  pendente: { label: "Pendente", icon: CircleDashed, cls: "border-yellow-500/40 bg-yellow-500/10 text-yellow-300" },
  expirado: { label: "Expirado", icon: CircleX, cls: "border-red-500/40 bg-red-500/10 text-red-300" },
  suspenso: { label: "Suspenso", icon: CirclePause, cls: "border-muted-foreground/30 bg-muted text-muted-foreground" },
};

export function GuildStatusBadge({ status, className }: { status: GuildStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium", s.cls, className)}>
      <s.icon className="size-3" /> {s.label}
    </span>
  );
}
