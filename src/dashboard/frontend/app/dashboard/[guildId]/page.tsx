"use client";

import { ArrowRight, CalendarClock, Puzzle } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { moduleIcon } from "@/components/shell/nav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/auth-context";
import { fmtDate } from "@/lib/audit";
import { initials } from "@/lib/discord";

const DESCRICOES: Record<string, string> = {
  valorant: "Ranking, estatísticas, jogadores vinculados à Riot, partidas e temporadas.",
};

export default function GuildHome() {
  const { guildId } = useParams<{ guildId: string }>();
  const { guild } = useAuth();
  const g = guild(guildId);
  if (!g) return null;
  const dias = g.expiraEm ? Math.ceil((new Date(g.expiraEm).getTime() - Date.now()) / 864e5) : null;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Servidor"
        title={
          <span className="flex items-center gap-3">
            <Avatar className="size-11 rounded-xl ring-1 ring-border">
              <AvatarImage src={g.icon ?? undefined} alt="" />
              <AvatarFallback className="rounded-xl">{initials(g.name)}</AvatarFallback>
            </Avatar>
            <span className="truncate">{g.name}</span>
          </span>
        }
        description={`${g.memberCount.toLocaleString("pt-BR")} membros`}
        actions={
          dias != null && (
            <Badge variant={dias <= 3 ? "destructive" : "secondary"} className="gap-1">
              <CalendarClock className="size-3" /> Ativo até {fmtDate(g.expiraEm)}
            </Badge>
          )
        }
      />

      <div>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">Sistemas deste servidor</h2>
        {!g.modulos.length ? (
          <EmptyState icon={Puzzle} title="Nenhum sistema liberado" description="Peça ao dono do bot para ligar um sistema aqui." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {g.modulos.map((m) => {
              const Icon = moduleIcon(m.icone);
              return (
                <Link
                  key={m.slug}
                  href={`/dashboard/${g.id}/${m.slug}`}
                  className="group relative overflow-hidden rounded-2xl border bg-card p-5 transition-all hover:border-primary/40"
                >
                  <div className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full opacity-20 blur-3xl" style={{ background: m.cor }} />
                  <div className="flex items-start gap-4">
                    <div className="rounded-xl p-3" style={{ background: `${m.cor}1f`, color: m.cor }}>
                      <Icon className="size-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{m.nome}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{DESCRICOES[m.slug] ?? ""}</p>
                      <p className="mt-3 text-xs text-muted-foreground">{m.permissoes.length} permissão(ões) para você</p>
                    </div>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
