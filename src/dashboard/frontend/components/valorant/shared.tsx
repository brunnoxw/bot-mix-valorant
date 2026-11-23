"use client";

import { Flame, Snowflake, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/auth-context";
import { initials } from "@/lib/discord";
import type { RiotRank, ValPlayer } from "@/lib/types";
import { cn } from "@/lib/utils";

export function useValorant() {
  const { guildId } = useParams<{ guildId: string }>();
  const { can } = useAuth();
  return {
    guildId,
    base: `/dashboard/${guildId}/valorant`,
    api: `/api/guilds/${guildId}/valorant`,
    can: (perm: string) => can(guildId, "valorant", perm),
  };
}

export function RankIcon({ rank, className }: { rank: Pick<RiotRank, "icone" | "tierNome"> | null | undefined; className?: string }) {
  if (!rank) return null;
  return <img src={rank.icone} alt={rank.tierNome} title={rank.tierNome} className={cn("size-6 shrink-0 object-contain", className)} loading="lazy" />;
}

export function RankBadge({ rank, compact }: { rank: RiotRank | null | undefined; compact?: boolean }) {
  if (!rank) return <span className="text-xs text-muted-foreground">Sem conta Riot</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <RankIcon rank={rank} />
      <span className="text-sm">
        {rank.tierNome}
        {!compact && rank.tier >= 3 && <span className="ml-1 text-xs text-muted-foreground">{rank.rr} RR</span>}
      </span>
    </span>
  );
}

export function PlayerCell({ p, base, size = "md" }: { p: ValPlayer; base: string; size?: "sm" | "md" }) {
  const name = p.username ?? p.userId;
  return (
    <Link href={`${base}/jogadores/${p.userId}`} className="group flex min-w-0 items-center gap-2.5">
      <Avatar className={cn("ring-1 ring-border", size === "sm" ? "size-7" : "size-9")}>
        <AvatarImage src={p.avatar ?? undefined} alt="" />
        <AvatarFallback className="text-[10px]">{initials(name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium group-hover:text-primary">{name}</p>
        {p.riot ? (
          <p className="truncate text-xs text-muted-foreground">
            {p.riot.nome}
            {p.riot.tag && <span className="opacity-60">#{p.riot.tag}</span>}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground/70">não vinculado</p>
        )}
      </div>
    </Link>
  );
}

export function Streak({ n }: { n: number }) {
  if (Math.abs(n) < 2) return null;
  const hot = n > 0;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", hot ? "text-orange-400" : "text-sky-400")}>
          {hot ? <Flame className="size-3.5" /> : <Snowflake className="size-3.5" />}
          {Math.abs(n)}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {Math.abs(n)} {hot ? "vitórias" : "derrotas"} seguidas
      </TooltipContent>
    </Tooltip>
  );
}

export function EloDelta({ value, className }: { value: number; className?: string }) {
  if (!value) return <span className={cn("text-xs text-muted-foreground", className)}>±0</span>;
  const up = value > 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums", up ? "text-success" : "text-destructive", className)}>
      {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {up ? "+" : ""}
      {value}
    </span>
  );
}

export const MEDALHAS = ["#F5C451", "#C9D1D9", "#D08A4E"];

export function fmtDuration(ms: number | null | undefined) {
  if (!ms) return "—";
  const m = Math.round(ms / 60000);
  return `${m} min`;
}
