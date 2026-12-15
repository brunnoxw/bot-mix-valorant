"use client";

import { Ban, Hash, Loader2, Radio, RefreshCw, Send, Swords } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RankIcon, useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/audit";
import { initials } from "@/lib/discord";
import type { LiveMix, MixPlayer } from "@/lib/types";

const STATUS: Record<string, { label: string; cls: string }> = {
  lados: { label: "Escolhendo lado", cls: "border-yellow-500/40 bg-yellow-500/10 text-yellow-300" },
  mapa: { label: "Escolhendo mapa", cls: "border-yellow-500/40 bg-yellow-500/10 text-yellow-300" },
  jogando: { label: "Em jogo", cls: "border-primary/40 bg-primary/10 text-primary" },
  resultado: { label: "Conferindo resultado", cls: "border-sky-500/40 bg-sky-500/10 text-sky-300" },
};

function Time({ nome, cor, players, vagas }: { nome: string; cor: string; players: MixPlayer[]; vagas?: number }) {
  return (
    <div className="min-w-0 flex-1 rounded-lg border" style={{ borderColor: `${cor}40` }}>
      <div className="flex items-center justify-between border-b px-3 py-1.5 text-xs font-semibold" style={{ background: `${cor}14`, color: cor }}>
        {nome}
        <span className="text-muted-foreground">{players.length}{vagas != null ? `/${vagas}` : ""}</span>
      </div>
      <ul className="divide-y">
        {players.map((p, i) => (
          <li key={p.userId} className="flex items-center gap-2 px-3 py-1.5 text-sm">
            <Avatar className="size-6">
              <AvatarImage src={p.avatar ?? undefined} alt="" />
              <AvatarFallback className="text-[9px]">{initials(p.username ?? "?")}</AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1 truncate">
              {i === 0 && "👑 "}
              {p.username ?? p.userId}
            </span>
            <RankIcon rank={p.riot?.rank} className="size-5" />
            <span className="w-12 text-right text-xs font-semibold tabular-nums">{p.elo}</span>
          </li>
        ))}
        {!players.length && <li className="px-3 py-2 text-xs text-muted-foreground">Ninguém ainda</li>}
      </ul>
    </div>
  );
}

export default function MixAoVivo() {
  const { api: base, can } = useValorant();
  const { data, loading, reload } = useApi<LiveMix>(`${base}/mix`);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(reload, 10_000);
    return () => clearInterval(t);
  }, [reload]);

  async function publicar(channelId?: string) {
    setBusy(`pub:${channelId ?? ""}`);
    try {
      await api(`${base}/fila/publicar`, { method: "POST", body: channelId ? { channelId } : {} });
      toast.success("Painel da fila publicado no Discord.");
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function cancelar(id: string) {
    setBusy(id);
    try {
      await api(`${base}/mix/${id}/cancelar`, { method: "POST" });
      toast.success("Mix cancelado. Os pontos não foram alterados.");
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  if (!data) return <Skeleton className="h-96 rounded-xl" />;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Valorant · Ao vivo"
        title={
          <span className="flex items-center gap-2">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
            </span>
            Mix ao vivo
          </span>
        }
        description="Filas abertas e mixes em andamento. Atualiza a cada 10 segundos."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
              <RefreshCw className={loading ? "animate-spin" : ""} /> Atualizar
            </Button>
            {can("config") && (
              <Button size="sm" onClick={() => publicar()} disabled={!!busy}>
                {busy === "pub:" ? <Loader2 className="animate-spin" /> : <Send />} Publicar painel da fila
              </Button>
            )}
          </>
        }
      />

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Em andamento ({data.mixes.length})</h2>
        {!data.mixes.length ? (
          <EmptyState icon={Swords} title="Nenhum mix rolando agora" description="Quando os times enchem e alguém clica em Iniciar mix, ele aparece aqui." />
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {data.mixes.map((m) => (
              <Card key={m.id} className="gap-3">
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">
                      Mix #{m.numero} · {m.tamanho}v{m.tamanho}
                      {m.mapa && <span className="text-muted-foreground"> · {m.mapa}</span>}
                    </CardTitle>
                    <CardDescription>começou {timeAgo(m.iniciadoEm)}</CardDescription>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${STATUS[m.status]?.cls}`}>{STATUS[m.status]?.label}</span>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Time nome={`VERMELHO${m.ladoRed ? ` · ${m.ladoRed}` : ""}`} cor="#FF4655" players={m.red} />
                    <Time nome="AZUL" cor="#3DB2FF" players={m.blue} />
                  </div>
                  {can("matches") && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={busy === m.id}>
                          {busy === m.id ? <Loader2 className="animate-spin" /> : <Ban />} Cancelar mix
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Cancelar o Mix #{m.numero}?</AlertDialogTitle>
                          <AlertDialogDescription>As calls são apagadas e ninguém ganha ou perde pontos. A mensagem no Discord vira “cancelado”.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Voltar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => cancelar(m.id)} className="bg-destructive text-white hover:bg-destructive/90">
                            Cancelar mix
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Filas ({data.filas.length})</h2>
        {!data.filas.length ? (
          <EmptyState icon={Radio} title="Nenhum painel de fila publicado" description="Defina o canal da fila em Configurações e clique em Publicar painel da fila (ou use /valorant painel)." />
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {data.filas.map((f) => (
              <Card key={f.channelId} className="gap-3">
                <CardHeader className="flex flex-row items-center justify-between gap-3">
                  <CardTitle className="flex items-center gap-1.5 text-base">
                    <Hash className="size-4 text-muted-foreground" /> {f.channelName ?? f.channelId}
                    <Badge variant="secondary" className="ml-1">
                      {f.red.length + f.blue.length}/{f.tamanho * 2}
                    </Badge>
                  </CardTitle>
                  {can("config") && (
                    <Button variant="outline" size="sm" onClick={() => publicar(f.channelId)} disabled={!!busy}>
                      {busy === `pub:${f.channelId}` ? <Loader2 className="animate-spin" /> : <Send />} {f.publicada ? "Republicar" : "Publicar"}
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="flex flex-col gap-2 sm:flex-row">
                  <Time nome="VERMELHO" cor="#FF4655" players={f.red} vagas={f.tamanho} />
                  <Time nome="AZUL" cor="#3DB2FF" players={f.blue} vagas={f.tamanho} />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
