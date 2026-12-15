"use client";

import { ArrowLeft, Ban, Clock, Copy, Globe, Loader2, Swords } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/dashboard/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MatchTeams, teamInfo } from "@/components/valorant/match-teams";
import { fmtDuration, useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { api as call, errorMessage } from "@/lib/api";
import { fmtDate } from "@/lib/audit";
import type { ValMatch } from "@/lib/types";

export default function PartidaPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const { api, base, can } = useValorant();
  const { data, loading, error, reload } = useApi<{ match: ValMatch }>(`${api}/matches/${matchId}`);
  const [voiding, setVoiding] = useState(false);

  if (error) return <EmptyState icon={Swords} title={error.message} />;
  if (loading || !data) return <Skeleton className="h-[520px] rounded-2xl" />;
  const m = data.match;
  const vencedor = m.vencedor ? teamInfo(m.vencedor) : null;

  async function anular() {
    setVoiding(true);
    try {
      await call(`${api}/matches/${m.id}/void`, { method: "POST" });
      toast.success("Partida anulada. ELO e estatísticas foram revertidos.");
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setVoiding(false);
    }
  }

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
        <Link href={`${base}/partidas`}>
          <ArrowLeft /> Partidas
        </Link>
      </Button>

      <div className="relative overflow-hidden rounded-2xl border">
        {m.mapa.splash && <img src={m.mapa.splash} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />}
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-background/20" />
        <div className="relative flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="pt-1 text-5xl font-display uppercase leading-none tracking-wide">{m.mapa.nome}</h1>
              {m.status === "anulada" && <Badge variant="destructive">Anulada</Badge>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span>{fmtDate(m.iniciadaEm, true)}</span>
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" /> {fmtDuration(m.duracaoMs)}
              </span>
              {m.servidor && (
                <span className="flex items-center gap-1">
                  <Globe className="size-3.5" /> {m.servidor}
                </span>
              )}
              <button
                type="button"
                className="flex items-center gap-1 font-mono text-xs hover:text-foreground"
                onClick={() => navigator.clipboard.writeText(m.matchId).then(() => toast.success("ID copiado"))}
              >
                <Copy className="size-3" /> {m.matchId.slice(0, 8)}…
              </button>
            </p>
          </div>
          <div className="flex items-end gap-4">
            <div className="text-right">
              <p className="text-5xl font-black tabular-nums">
                <span className="text-[#FF4655]">{m.times.find((t) => t.id === "Red")?.rounds ?? 0}</span>
                <span className="mx-2 text-muted-foreground">:</span>
                <span className="text-[#3EA6FF]">{m.times.find((t) => t.id === "Blue")?.rounds ?? 0}</span>
              </p>
              <p className="text-sm" style={{ color: vencedor?.cor }}>
                {vencedor ? `${vencedor.nome} venceu` : "Empate"}
              </p>
            </div>
          </div>
        </div>
      </div>

      <MatchTeams match={m} base={base} />

      {can("matches") && m.status === "valida" && (
        <div className="flex justify-end">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="text-destructive hover:text-destructive" disabled={voiding}>
                {voiding ? <Loader2 className="animate-spin" /> : <Ban />} Anular partida
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Anular esta partida?</AlertDialogTitle>
                <AlertDialogDescription>
                  O ELO e as estatísticas aplicados a cada jogador são revertidos. A partida continua no histórico como anulada. Só funciona para partidas da
                  temporada atual.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={anular} className="bg-destructive text-white hover:bg-destructive/90">
                  Anular
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );
}
