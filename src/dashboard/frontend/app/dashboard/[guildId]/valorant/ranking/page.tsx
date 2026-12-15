"use client";

import { ChevronLeft, ChevronRight, Crown, Search, Trophy } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MEDALHAS, PlayerCell, RankBadge, Streak, useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { initials } from "@/lib/discord";
import type { ValLeaderboard, ValPlayer } from "@/lib/types";

const ORDENS = [
  ["elo", "ELO"],
  ["kd", "K/D"],
  ["acs", "ACS"],
  ["winrate", "Winrate"],
  ["hs", "HS%"],
  ["vitorias", "Vitórias"],
  ["mvps", "MVPs"],
  ["rank", "Rank Riot"],
] as const;
type Ordem = (typeof ORDENS)[number][0];

const valor = (p: ValPlayer, by: Ordem) =>
  ({
    elo: String(p.elo),
    kd: p.kd.toFixed(2),
    acs: String(p.acs),
    winrate: `${p.winrate}%`,
    hs: `${p.hs}%`,
    vitorias: String(p.vitorias),
    mvps: String(p.mvps),
    rank: p.riot?.rank.tierNome ?? "—",
  })[by];

const PAGE = 25;

function Podio({ rows, by, base }: { rows: ValPlayer[]; by: Ordem; base: string }) {
  const ordem = [rows[1], rows[0], rows[2]].filter(Boolean);
  return (
    <div className="grid grid-cols-3 items-end gap-3">
      {ordem.map((p) => {
        const pos = (p.posicao ?? 1) - 1;
        const primeiro = pos === 0;
        return (
          <Link
            key={p.userId}
            href={`${base}/jogadores/${p.userId}`}
            className="group relative flex flex-col items-center overflow-hidden rounded-2xl border bg-card px-2 pt-5 text-center transition-colors hover:border-primary/40"
            style={{ paddingBottom: primeiro ? 28 : 18 }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-25 blur-2xl" style={{ background: MEDALHAS[pos] }} />
            {primeiro && <Crown className="mb-1 size-5" style={{ color: MEDALHAS[0] }} />}
            <Avatar className={primeiro ? "size-20 ring-2" : "size-14 ring-2"} style={{ ["--tw-ring-color" as string]: MEDALHAS[pos] }}>
              <AvatarImage src={p.avatar ?? undefined} alt="" />
              <AvatarFallback>{initials(p.username ?? "?")}</AvatarFallback>
            </Avatar>
            <p className="mt-2 w-full truncate text-sm font-semibold group-hover:text-primary">{p.username ?? p.userId}</p>
            <p className="w-full truncate text-xs text-muted-foreground">{p.riot ? `${p.riot.nome}${p.riot.tag ? `#${p.riot.tag}` : ""}` : "—"}</p>
            <p className="mt-2 text-xl font-bold tabular-nums sm:text-2xl">{valor(p, by)}</p>
            <span className="mt-1 text-xs font-bold" style={{ color: MEDALHAS[pos] }}>
              #{pos + 1}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

export default function RankingPage() {
  const { api, base } = useValorant();
  const [by, setBy] = useState<Ordem>("elo");
  const [q, setQ] = useState("");
  const [busca, setBusca] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setBusca(q.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, loading } = useApi<ValLeaderboard>(`${api}/leaderboard?by=${by}&limit=${PAGE}&skip=${page * PAGE}&search=${encodeURIComponent(busca)}`);
  const rows = data?.rows ?? [];
  const mostrarPodio = !busca && page === 0 && rows.length >= 3;
  const lista = mostrarPodio ? rows.slice(3) : rows;
  const paginas = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Valorant" icon={Trophy}
        title="Ranking"
        description={data?.minimoPartidas ? `${data.label}: mínimo de ${data.minimoPartidas} partidas para aparecer.` : "Classificação da temporada atual."}
        actions={
          <div className="relative w-full sm:w-60">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar jogador" className="pl-8" />
          </div>
        }
      />

      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <ToggleGroup
          type="single"
          value={by}
          onValueChange={(v) => {
            if (v) {
              setBy(v as Ordem);
              setPage(0);
            }
          }}
          variant="outline"
          size="sm"
          className="w-max"
        >
          {ORDENS.map(([v, l]) => (
            <ToggleGroupItem key={v} value={v} className="px-3 data-[state=on]:bg-primary/15 data-[state=on]:text-primary">
              {l}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {loading && !data ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : !rows.length ? (
        <EmptyState icon={Trophy} title="Ninguém no ranking ainda" description={busca ? "Nenhum jogador encontrado." : "Importe partidas para os jogadores aparecerem aqui."} />
      ) : (
        <>
          {mostrarPodio && <Podio rows={rows} by={by} base={base} />}
          {lista.length > 0 && (
            <Card className="py-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 pl-4">#</TableHead>
                    <TableHead>Jogador</TableHead>
                    <TableHead className="hidden md:table-cell">Rank Riot</TableHead>
                    <TableHead className="hidden text-right sm:table-cell">Partidas</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">V / D</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">K/D</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">ACS</TableHead>
                    <TableHead className="pr-4 text-right">{ORDENS.find(([v]) => v === by)?.[1]}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lista.map((p) => (
                    <TableRow key={p.userId}>
                      <TableCell className="pl-4 font-semibold text-muted-foreground tabular-nums">{p.posicao}</TableCell>
                      <TableCell className="w-full max-w-0 sm:w-[40%]">
                        <div className="flex items-center gap-2">
                          <PlayerCell p={p} base={base} size="sm" />
                          <Streak n={p.sequencia} />
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <RankBadge rank={p.riot?.rank} compact />
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums sm:table-cell">{p.partidas}</TableCell>
                      <TableCell className="hidden text-right tabular-nums lg:table-cell">
                        <span className="text-primary">{p.vitorias}</span> / <span className="text-red-400">{p.derrotas}</span>
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums lg:table-cell">{p.kd.toFixed(2)}</TableCell>
                      <TableCell className="hidden text-right tabular-nums lg:table-cell">{p.acs}</TableCell>
                      <TableCell className="pr-4 text-right text-base font-bold tabular-nums">{valor(p, by)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
          {paginas > 1 && (
            <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
              Página {page + 1} de {paginas}
              <Button variant="outline" size="icon" className="size-8" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Anterior">
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="icon" className="size-8" disabled={page + 1 >= paginas} onClick={() => setPage(page + 1)} aria-label="Próxima">
                <ChevronRight />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
