"use client";

import { ChevronLeft, ChevronRight, Crown, Swords } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ImportMatchDialog } from "@/components/valorant/import-match-dialog";
import { fmtDuration, useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { fmtDate } from "@/lib/audit";
import type { ValMatch } from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE = 12;

export default function PartidasPage() {
  const { api, base, can } = useValorant();
  const [status, setStatus] = useState("todas");
  const [page, setPage] = useState(0);
  const { data, loading, reload } = useApi<{ total: number; temporada: number; rows: ValMatch[] }>(
    `${api}/matches?limit=${PAGE}&skip=${page * PAGE}${status !== "todas" ? `&status=${status}` : ""}`
  );
  const paginas = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Valorant" icon={Swords}
        title="Partidas"
        description="Partidas personalizadas importadas da HenrikDev nesta temporada."
        actions={can("matches") && <ImportMatchDialog onImported={() => reload()} />}
      />
      <ToggleGroup
        type="single"
        value={status}
        onValueChange={(v) => {
          if (v) {
            setStatus(v);
            setPage(0);
          }
        }}
        variant="outline"
        size="sm"
      >
        <ToggleGroupItem value="todas" className="px-3">
          Todas
        </ToggleGroupItem>
        <ToggleGroupItem value="valida" className="px-3">
          Válidas
        </ToggleGroupItem>
        <ToggleGroupItem value="anulada" className="px-3">
          Anuladas
        </ToggleGroupItem>
      </ToggleGroup>

      {loading && !data ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: skeleton
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : !data?.rows.length ? (
        <EmptyState icon={Swords} title="Nenhuma partida" description="Importe uma partida personalizada pelo botão acima." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.rows.map((m) => {
            const red = m.times.find((t) => t.id === "Red");
            const blue = m.times.find((t) => t.id === "Blue");
            const mvp = m.jogadores.find((j) => j.mvp);
            return (
              <Link
                key={m.id}
                href={`${base}/partidas/${m.id}`}
                className={cn("group relative overflow-hidden rounded-2xl border transition-colors hover:border-primary/40", m.status === "anulada" && "opacity-60")}
              >
                {m.mapa.splash && <img src={m.mapa.splash} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30 transition-transform duration-500 group-hover:scale-105" loading="lazy" />}
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/80 to-card/30" />
                <div className="relative flex h-44 flex-col justify-between p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-lg font-bold">{m.mapa.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {fmtDate(m.iniciadaEm, true)} · {fmtDuration(m.duracaoMs)}
                      </p>
                    </div>
                    {m.status === "anulada" && <Badge variant="destructive">Anulada</Badge>}
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <p className="text-3xl font-black tabular-nums">
                      <span className={red?.venceu ? "text-[#FF4655]" : "text-[#FF4655]/60"}>{red?.rounds ?? 0}</span>
                      <span className="mx-1.5 text-muted-foreground">:</span>
                      <span className={blue?.venceu ? "text-[#3EA6FF]" : "text-[#3EA6FF]/60"}>{blue?.rounds ?? 0}</span>
                    </p>
                    {mvp && (
                      <span className="flex items-center gap-1.5 rounded-full border bg-background/60 py-1 pr-2.5 pl-1 text-xs backdrop-blur">
                        {mvp.agente.icone && <img src={mvp.agente.icone} alt="" className="size-5 rounded-full" />}
                        <Crown className="size-3 text-yellow-400" />
                        <span className="max-w-24 truncate">{mvp.nome}</span>
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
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
