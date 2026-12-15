"use client";

import { CalendarRange, ChevronDown, Flag, Loader2, Trophy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { MEDALHAS, useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { api as call, errorMessage } from "@/lib/api";
import { fmtDate } from "@/lib/audit";
import type { ValTemporada } from "@/lib/types";

type Linha = { posicao: number; userId: string; username: string | null; riot: string | null; elo: number; partidas: number; vitorias: number; kd: number; acs: number };
type Encerrada = { _id: string; numero: number; nome: string; iniciadaEm: string; encerradaEm: string; partidas: number; classificacao: Linha[] };

const SUAVE = [
  { v: 0, label: "Total", desc: "Todos voltam ao ELO inicial." },
  { v: 0.25, label: "Leve", desc: "Mantém 25% da diferença." },
  { v: 0.5, label: "Média", desc: "Mantém metade da diferença." },
  { v: 0.75, label: "Suave", desc: "Mantém 75% da diferença." },
];

function EncerrarDialog({ atual, onDone }: { atual: ValTemporada; onDone: () => void }) {
  const { api } = useValorant();
  const [open, setOpen] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const [proximoNome, setProximoNome] = useState(`Temporada ${atual.numero + 1}`);
  const [suavizacao, setSuavizacao] = useState(0);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      const r = await call<{ jogadores: number; partidas: number }>(`${api}/seasons/end`, { method: "POST", body: { confirmacao, proximoNome, suavizacao } });
      toast.success(`${atual.nome} encerrada (${r.partidas} partidas, ${r.jogadores} jogadores). Nova temporada iniciada!`);
      setOpen(false);
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="text-destructive hover:text-destructive">
          <Flag /> Encerrar temporada
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Encerrar {atual.nome}?</DialogTitle>
          <DialogDescription>
            A classificação atual fica salva no histórico, as estatísticas de todos zeram e o ELO é resetado conforme abaixo. Não dá para desfazer.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Reset do ELO</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SUAVE.map((s) => (
                <button
                  key={s.v}
                  type="button"
                  onClick={() => setSuavizacao(s.v)}
                  className={`rounded-lg border p-2 text-left text-sm transition-colors ${suavizacao === s.v ? "border-primary/40 bg-primary/[0.07] shadow-[0_0_18px] shadow-primary/10" : "hover:bg-primary/[0.05]"}`}
                >
                  <span className="block font-medium">{s.label}</span>
                  <span className="block text-[11px] text-muted-foreground">{s.desc}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="prox">Nome da próxima temporada</Label>
            <Input id="prox" value={proximoNome} maxLength={40} onChange={(e) => setProximoNome(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="conf">
              Digite <span className="font-mono text-primary">{atual.nome}</span> para confirmar
            </Label>
            <Input id="conf" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} autoComplete="off" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="destructive" disabled={confirmacao !== atual.nome || busy} onClick={submit}>
            {busy && <Loader2 className="animate-spin" />} Encerrar e iniciar nova
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Classificacao({ numero }: { numero: number }) {
  const { api } = useValorant();
  const { data, loading } = useApi<{ temporada: Encerrada }>(`${api}/seasons/${numero}`);
  if (loading || !data) return <Skeleton className="h-40" />;
  return (
    <div className="max-h-96 overflow-y-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
          <tr>
            <th className="p-2 pl-3 text-left">#</th>
            <th className="p-2 text-left">Jogador</th>
            <th className="p-2 text-right">ELO</th>
            <th className="hidden p-2 text-right sm:table-cell">Partidas</th>
            <th className="hidden p-2 text-right sm:table-cell">K/D</th>
            <th className="p-2 pr-3 text-right">ACS</th>
          </tr>
        </thead>
        <tbody>
          {data.temporada.classificacao.map((l) => (
            <tr key={l.userId} className="border-t">
              <td className="p-2 pl-3 font-semibold tabular-nums" style={{ color: MEDALHAS[l.posicao - 1] }}>
                {l.posicao}
              </td>
              <td className="p-2">
                {l.username ?? l.userId}
                {l.riot && <span className="ml-1 text-xs text-muted-foreground">{l.riot}</span>}
              </td>
              <td className="p-2 text-right font-semibold tabular-nums">{l.elo}</td>
              <td className="hidden p-2 text-right tabular-nums sm:table-cell">{l.partidas}</td>
              <td className="hidden p-2 text-right tabular-nums sm:table-cell">{l.kd}</td>
              <td className="p-2 pr-3 text-right tabular-nums">{l.acs}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function TemporadasPage() {
  const { api, can } = useValorant();
  const { data, loading, reload } = useApi<{ atual: ValTemporada; encerradas: Encerrada[] }>(`${api}/seasons`);
  const [aberta, setAberta] = useState<number | null>(null);

  if (loading || !data) return <Skeleton className="h-96 rounded-2xl" />;
  const dias = Math.max(1, Math.ceil((Date.now() - new Date(data.atual.iniciadaEm).getTime()) / 864e5));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Valorant" icon={CalendarRange} title="Temporadas" description="Encerre a temporada para congelar o ranking e começar do zero." />

      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-primary/15 blur-3xl" />
        <CardHeader>
          <CardDescription>Temporada atual</CardDescription>
          <CardTitle className="text-2xl">{data.atual.nome}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Começou em {fmtDate(data.atual.iniciadaEm)} · {dias} dia(s) rodando
          </p>
          {can("seasons") && <EncerrarDialog atual={data.atual} onDone={reload} />}
        </CardContent>
      </Card>

      <div>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">Temporadas encerradas</h2>
        {!data.encerradas.length ? (
          <EmptyState icon={CalendarRange} title="Nenhuma temporada encerrada ainda" />
        ) : (
          <div className="space-y-3">
            {data.encerradas.map((s) => (
              <Card key={s._id} className="gap-0 py-0">
                <button type="button" className="flex w-full items-center gap-4 p-4 text-left" onClick={() => setAberta(aberta === s.numero ? null : s.numero)}>
                  <div className="rounded-xl bg-primary/10 p-2.5 text-primary ring-1 ring-primary/15">
                    <Trophy className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{s.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      {fmtDate(s.iniciadaEm)} → {fmtDate(s.encerradaEm)} · {s.partidas} partidas
                    </p>
                  </div>
                  <div className="hidden items-center gap-2 md:flex">
                    {s.classificacao.slice(0, 3).map((l) => (
                      <span key={l.userId} className="rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: `${MEDALHAS[l.posicao - 1]}66` }}>
                        <span style={{ color: MEDALHAS[l.posicao - 1] }}>{l.posicao}º</span> {l.username ?? l.userId}
                      </span>
                    ))}
                  </div>
                  <ChevronDown className={`size-4 text-muted-foreground transition-transform ${aberta === s.numero ? "rotate-180" : ""}`} />
                </button>
                {aberta === s.numero && (
                  <div className="border-t p-4">
                    <Classificacao numero={s.numero} />
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
