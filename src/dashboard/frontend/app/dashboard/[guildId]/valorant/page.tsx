"use client";

import { Activity, ArrowRight, Crown, Crosshair, Gauge, Link2, Map as MapIcon, Swords, Target, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ActivityChart, MapsBars, RanksChart } from "@/components/valorant/charts";
import { ImportMatchDialog } from "@/components/valorant/import-match-dialog";
import { MEDALHAS, PlayerCell, RankIcon, Streak, useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { fmtDate, timeAgo } from "@/lib/audit";
import { initials } from "@/lib/discord";
import type { ValOverview, ValPlayer } from "@/lib/types";

function Destaque({ icon: Icon, titulo, p, valor, base }: { icon: React.ComponentType<{ className?: string }>; titulo: string; p: ValPlayer | null; valor: (p: ValPlayer) => string; base: string }) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex items-center gap-3 p-4">
        <div className="rounded-xl bg-primary/10 p-2 text-primary ring-1 ring-primary/15">
          <Icon className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{titulo}</p>
          {p ? (
            <Link href={`${base}/jogadores/${p.userId}`} className="flex items-center gap-2 hover:text-primary">
              <span className="truncate text-sm font-medium">{p.username ?? p.userId}</span>
            </Link>
          ) : (
            <p className="text-sm text-muted-foreground">—</p>
          )}
        </div>
        {p && <span className="text-lg font-bold tabular-nums">{valor(p)}</span>}
      </CardContent>
    </Card>
  );
}

export default function ValorantOverview() {
  const { api, base, can } = useValorant();
  const { data, loading, error, reload } = useApi<ValOverview>(`${api}/overview`);

  if (error) return <EmptyState icon={Crosshair} title="Não foi possível carregar" description={error.message} />;
  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-80" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: skeleton
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  const { totais, destaques, top, temporada } = data;
  const vazio = totais.partidas === 0;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Valorant · Visão geral"
        title={
          <span className="flex items-center gap-2">
            <Crosshair className="size-6 text-[#FF4655]" /> Valorant
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{temporada.nome}</Badge> desde {fmtDate(temporada.iniciadaEm)}
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`${base}/ranking`}>
                <Trophy /> Ranking completo
              </Link>
            </Button>
            {can("matches") && <ImportMatchDialog onImported={reload} />}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={Swords} label="Partidas" value={totais.partidas} hint="na temporada" tone={totais.partidas ? "ok" : "default"} />
        <StatCard icon={Users} label="Jogadores ativos" value={totais.ativos} hint={`${totais.jogadores} registrados`} />
        <StatCard icon={Link2} label="Contas Riot" value={totais.vinculados} hint={totais.jogadores ? `${Math.round((totais.vinculados / totais.jogadores) * 100)}% vinculados` : "ninguém ainda"} />
        <StatCard icon={MapIcon} label="Mapas jogados" value={data.mapas.length} hint={data.mapas[0] ? `mais jogado: ${data.mapas[0].nome}` : "—"} />
      </div>

      {vazio ? (
        <EmptyState
          icon={Swords}
          title="Nenhuma partida nesta temporada"
          description="Importe uma partida personalizada pelo ID (ou das últimas de um jogador) para começar o ranking. Os jogadores vinculam a conta com /valorant vincular."
          action={can("matches") && <ImportMatchDialog onImported={reload} />}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Destaque icon={Trophy} titulo="Maior ELO" p={destaques.elo} valor={(p) => String(p.elo)} base={base} />
            <Destaque icon={Target} titulo={`Melhor K/D (mín. ${data.minimoPartidas})`} p={destaques.kd} valor={(p) => p.kd.toFixed(2)} base={base} />
            <Destaque icon={Gauge} titulo={`Melhor ACS (mín. ${data.minimoPartidas})`} p={destaques.acs} valor={(p) => String(p.acs)} base={base} />
            <Destaque icon={Crown} titulo="Mais MVPs" p={destaques.mvps} valor={(p) => String(p.mvps)} base={base} />
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Trophy className="size-4 text-primary" /> Top 5
                  </CardTitle>
                  <CardDescription>Por ELO na temporada.</CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href={`${base}/ranking`}>
                    Ver tudo <ArrowRight />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                <ol className="space-y-1">
                  {top.map((p, i) => (
                    <li key={p.userId} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-primary/[0.04]">
                      <span className="w-5 text-center text-sm font-bold tabular-nums" style={{ color: MEDALHAS[i] ?? "var(--muted-foreground)" }}>
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <PlayerCell p={p} base={base} size="sm" />
                      </div>
                      <Streak n={p.sequencia} />
                      <RankIcon rank={p.riot?.rank} className="size-5" />
                      <span className="w-14 text-right font-semibold tabular-nums">{p.elo}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="size-4 text-primary" /> Partidas por dia
                </CardTitle>
                <CardDescription>Últimos 30 dias.</CardDescription>
              </CardHeader>
              <CardContent>
                <ActivityChart data={data.atividade} />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapIcon className="size-4 text-primary" /> Mapas
                </CardTitle>
                <CardDescription>Mais jogados na temporada.</CardDescription>
              </CardHeader>
              <CardContent>
                <MapsBars data={data.mapas.slice(0, 8)} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="size-4 text-primary" /> Agentes mais escolhidos
                </CardTitle>
                <CardDescription>Escolhas, winrate e ACS médio.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {data.agentes.slice(0, 9).map((a) => (
                    <div key={a.nome} className="flex items-center gap-2 rounded-lg border p-2">
                      {a.icone && <img src={a.icone} alt="" className="size-9 rounded-md bg-muted" loading="lazy" />}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{a.nome}</p>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {a.escolhas}× · {a.winrate}% · {a.acs} ACS
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Elos da Riot no servidor</CardTitle>
            <CardDescription>Rank competitivo oficial de quem vinculou a conta.</CardDescription>
          </CardHeader>
          <CardContent>{data.ranks.length ? <RanksChart data={data.ranks} /> : <p className="text-sm text-muted-foreground">Ninguém vinculou a conta ainda.</p>}</CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Swords className="size-4 text-primary" /> Últimas partidas
              </CardTitle>
              <CardDescription>Importadas da HenrikDev.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href={`${base}/partidas`}>
                Ver todas <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {!data.recentes.length && <p className="text-sm text-muted-foreground">Nenhuma partida ainda.</p>}
            {data.recentes.map((m) => {
              const mvp = m.jogadores.find((j) => j.mvp);
              return (
                <Link key={m.id} href={`${base}/partidas/${m.id}`} className="group flex items-center gap-3 overflow-hidden rounded-xl border p-2 transition-colors hover:border-primary/40">
                  {m.mapa.icone ? <img src={m.mapa.icone} alt="" className="h-12 w-24 shrink-0 rounded-lg object-cover" /> : <div className="h-12 w-24 rounded-lg bg-muted" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {m.mapa.nome}{" "}
                      <span className="ml-1 font-bold tabular-nums">
                        <span className="text-[#FF4655]">{m.times.find((t) => t.id === "Red")?.rounds ?? 0}</span>
                        <span className="mx-1 text-muted-foreground">:</span>
                        <span className="text-[#3EA6FF]">{m.times.find((t) => t.id === "Blue")?.rounds ?? 0}</span>
                      </span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {timeAgo(m.iniciadaEm ?? m.criadaEm)}
                      {mvp && ` · MVP ${mvp.nome} (${mvp.acs} ACS)`}
                    </p>
                  </div>
                  {mvp?.agente.icone && (
                    <Avatar className="size-8">
                      <AvatarImage src={mvp.agente.icone} alt="" />
                      <AvatarFallback>{initials(mvp.nome)}</AvatarFallback>
                    </Avatar>
                  )}
                  <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary" />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
