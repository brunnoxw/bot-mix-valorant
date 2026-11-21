"use client";

import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LinkPlayerDialog, PlayerActions } from "@/components/valorant/player-dialogs";
import { PlayerCell, RankBadge, useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { timeAgo } from "@/lib/audit";
import type { ValPlayer } from "@/lib/types";

const PAGE = 25;

export default function JogadoresPage() {
  const { api, base, can } = useValorant();
  const [q, setQ] = useState("");
  const [busca, setBusca] = useState("");
  const [vinculo, setVinculo] = useState("todos");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setBusca(q.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, setData, loading, reload } = useApi<{ total: number; rows: ValPlayer[] }>(
    `${api}/players?limit=${PAGE}&skip=${page * PAGE}&search=${encodeURIComponent(busca)}${vinculo !== "todos" ? `&vinculo=${vinculo}` : ""}`
  );
  const paginas = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE));
  const update = (p: ValPlayer) => setData((d) => (d ? { ...d, rows: d.rows.map((x) => (x.userId === p.userId ? { ...x, ...p } : x)) } : d));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Valorant" icon={Users}
        title="Jogadores"
        description={`${data?.total ?? "…"} jogador(es) registrados neste servidor.`}
        actions={can("players") && <LinkPlayerDialog onLinked={() => reload()} />}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, Riot ID ou ID do Discord" className="pl-8" />
        </div>
        <ToggleGroup
          type="single"
          value={vinculo}
          onValueChange={(v) => {
            if (v) {
              setVinculo(v);
              setPage(0);
            }
          }}
          variant="outline"
          size="sm"
        >
          <ToggleGroupItem value="todos" className="px-3">
            Todos
          </ToggleGroupItem>
          <ToggleGroupItem value="sim" className="px-3">
            Com conta Riot
          </ToggleGroupItem>
          <ToggleGroupItem value="nao" className="px-3">
            Sem conta
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {loading && !data ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : !data?.rows.length ? (
        <EmptyState icon={Users} title="Nenhum jogador encontrado" description="Jogadores aparecem quando vinculam a conta (/valorant vincular) ou jogam uma partida importada." />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Jogador</TableHead>
                <TableHead className="hidden md:table-cell">Rank Riot</TableHead>
                <TableHead className="text-right">ELO</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Partidas</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Winrate</TableHead>
                <TableHead className="hidden text-right lg:table-cell">K/D</TableHead>
                <TableHead className="hidden lg:table-cell">Última partida</TableHead>
                {can("players") && <TableHead className="w-10 pr-4" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((p) => (
                <TableRow key={p.userId}>
                  <TableCell className="w-full max-w-0 pl-4 sm:w-[34%]">
                    <PlayerCell p={p} base={base} />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <RankBadge rank={p.riot?.rank} />
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{p.elo}</TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">{p.partidas}</TableCell>
                  <TableCell className="hidden text-right tabular-nums lg:table-cell">{p.partidas ? `${p.winrate}%` : "—"}</TableCell>
                  <TableCell className="hidden text-right tabular-nums lg:table-cell">{p.partidas ? p.kd.toFixed(2) : "—"}</TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">{p.ultimaPartida ? timeAgo(p.ultimaPartida) : "—"}</TableCell>
                  {can("players") && (
                    <TableCell className="pr-4">
                      <PlayerActions p={p} onChange={update} />
                    </TableCell>
                  )}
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
    </div>
  );
}
