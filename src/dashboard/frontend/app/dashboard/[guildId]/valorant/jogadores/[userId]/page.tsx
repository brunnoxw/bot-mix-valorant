"use client";

import { ArrowLeft, Crown, Swords, UserX } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/dashboard/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LinkPlayerDialog, PlayerActions } from "@/components/valorant/player-dialogs";
import { EloDelta, RankIcon, Streak, useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { fmtDate, timeAgo } from "@/lib/audit";
import { initials } from "@/lib/discord";
import type { ValMatch, ValMatchPlayer, ValPlayer } from "@/lib/types";
import { cn } from "@/lib/utils";

type Res = {
  player: ValPlayer;
  posicao: number | null;
  agentes: { nome: string; icone: string | null; partidas: number; winrate: number; acs: number; kd: number }[];
  partidas: (ValMatch & { eu?: ValMatchPlayer; venceu: boolean | null })[];
};

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm p-4">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export default function JogadorPage() {
  const { userId } = useParams<{ userId: string }>();
  const { api, base, can } = useValorant();
  const { data, setData, loading, error, reload } = useApi<Res>(`${api}/players/${userId}`);

  if (error) return <EmptyState icon={UserX} title={error.message} action={<Button asChild variant="outline"><Link href={`${base}/jogadores`}>Voltar</Link></Button>} />;
  if (loading || !data) return <Skeleton className="h-[480px] rounded-2xl" />;

  const { player: p } = data;
  const name = p.username ?? p.userId;
  const update = (np: ValPlayer) => setData((d) => (d ? { ...d, player: { ...d.player, ...np } } : d));

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
        <Link href={`${base}/jogadores`}>
          <ArrowLeft /> Jogadores
        </Link>
      </Button>

      <div className="relative overflow-hidden rounded-2xl border bg-card">
        {p.riot?.cardWide && (
          <img src={p.riot.cardWide} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-card via-card/85 to-card/40" />
        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
          <Avatar className="size-20 ring-2 ring-primary/50 sm:size-24">
            <AvatarImage src={p.avatar ?? undefined} alt="" />
            <AvatarFallback className="text-lg">{initials(name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate pt-1 text-4xl font-display uppercase leading-none tracking-wide">{name}</h1>
              {data.posicao && p.partidas > 0 && <Badge className="gap-1">#{data.posicao} no ranking</Badge>}
              <Streak n={p.sequencia} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {p.riot ? (
                <>
                  {p.riot.nome}{p.riot.tag && `#${p.riot.tag}`} · nível {p.riot.nivel} · {p.riot.regiao.toUpperCase()} · vinculado {timeAgo(p.riot.vinculadoEm)}
                </>
              ) : (
                "Conta Riot não vinculada"
              )}
            </p>
            <p className="mt-3 text-3xl font-bold text-primary tabular-nums">
              {p.elo} <span className="text-base font-medium text-muted-foreground">ELO · pico {p.eloPico}</span>
            </p>
          </div>
          <div className="flex items-center gap-4 sm:flex-col sm:items-end">
            {p.riot && (
              <div className="flex items-center gap-3 rounded-xl border bg-background/50 px-4 py-3 backdrop-blur">
                <RankIcon rank={p.riot.rank} className="size-12" />
                <div>
                  <p className="font-semibold">{p.riot.rank.tierNome}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.riot.rank.tier >= 3 ? `${p.riot.rank.rr} RR` : "sem rank"}
                    {p.riot.rank.picoTierNome && ` · pico ${p.riot.rank.picoTierNome}`}
                  </p>
                </div>
              </div>
            )}
            {can("players") && (
              <div className="flex items-center gap-1">
                {!p.riot && <LinkPlayerDialog defaultUserId={p.userId} onLinked={() => reload()} />}
                <PlayerActions p={p} onChange={update} />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Partidas" value={p.partidas} sub={`${p.vitorias}V · ${p.derrotas}D`} />
        <Stat label="Winrate" value={`${p.winrate}%`} />
        <Stat label="K/D" value={p.kd.toFixed(2)} sub={`${p.kills} / ${p.deaths} / ${p.assists}`} />
        <Stat label="ACS" value={p.acs} sub={`ADR ${p.adr}`} />
        <Stat label="HS%" value={`${p.hs}%`} />
        <Stat label="MVPs" value={p.mvps} sub={p.partidas ? `${Math.round((p.mvps / p.partidas) * 100)}% das partidas` : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Agentes</CardTitle>
            <CardDescription>Na temporada atual.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {!data.agentes.length && <p className="text-sm text-muted-foreground">Sem partidas ainda.</p>}
            {data.agentes.map((a) => (
              <div key={a.nome} className="flex items-center gap-3 rounded-lg border p-2">
                {a.icone && <img src={a.icone} alt="" className="size-10 rounded-md bg-muted" />}
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{a.nome}</p>
                  <p className="text-xs text-muted-foreground">{a.partidas} partida(s)</p>
                </div>
                <div className="text-right text-xs tabular-nums">
                  <p>
                    <span className="font-semibold">{a.winrate}%</span> WR
                  </p>
                  <p className="text-muted-foreground">
                    {a.acs} ACS · {a.kd} K/D
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Swords className="size-4 text-primary" /> Histórico
            </CardTitle>
            <CardDescription>Últimas 15 partidas da temporada.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {!data.partidas.length && <p className="text-sm text-muted-foreground">Nenhuma partida importada com este jogador.</p>}
            {data.partidas.map((m) => (
              <Link
                key={m.id}
                href={`${base}/partidas/${m.id}`}
                className={cn(
                  "flex items-center gap-3 rounded-lg border-l-4 bg-card/50 p-2 pl-3 transition-colors hover:bg-primary/[0.04]",
                  m.venceu === true ? "border-l-success" : m.venceu === false ? "border-l-destructive" : "border-l-muted"
                )}
              >
                {m.eu?.agente.icone && <img src={m.eu.agente.icone} alt={m.eu.agente.nome} className="size-9 rounded-md bg-muted" />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {m.mapa.nome} · <span className={m.venceu ? "text-success" : "text-destructive"}>{m.venceu ? "Vitória" : m.venceu === false ? "Derrota" : "Empate"}</span>{" "}
                    {m.eu?.mvp && <Crown className="inline size-3.5 text-yellow-400" aria-label="MVP" />}
                  </p>
                  <p className="text-xs text-muted-foreground">{fmtDate(m.iniciadaEm, true)}</p>
                </div>
                {m.eu && (
                  <div className="text-right text-xs tabular-nums">
                    <p className="font-semibold">
                      {m.eu.kills}/{m.eu.deaths}/{m.eu.assists}
                    </p>
                    <p className="text-muted-foreground">{m.eu.acs} ACS</p>
                  </div>
                )}
                {m.eu && <EloDelta value={m.eu.eloDelta} className="w-12 justify-end" />}
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
