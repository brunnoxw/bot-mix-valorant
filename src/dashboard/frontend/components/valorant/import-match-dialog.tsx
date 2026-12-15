"use client";

import { ArrowLeft, Check, Download, Hash, History, Loader2, Search, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { UserPicker } from "@/components/dashboard/pickers";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage } from "@/lib/api";
import { fmtDate } from "@/lib/audit";
import type { ValMatch } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MatchTeams } from "./match-teams";
import { useValorant } from "./shared";

type Preview = { match: ValMatch; vinculados: number; minimo: number; podeImportar: boolean };
type Recent = { matchId: string; mapa: { nome: string; icone: string | null }; iniciadaEm: string | null; placar: string; jogadores: number; importada: boolean; naoConta?: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ImportMatchDialog({ onImported }: { onImported: (m: ValMatch) => void }) {
  const { api: base } = useValorant();
  const [open, setOpen] = useState(false);
  const [matchId, setMatchId] = useState("");
  const [userId, setUserId] = useState("");
  const [recentes, setRecentes] = useState<Recent[] | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<"preview" | "recent" | "import" | null>(null);

  const reset = () => {
    setMatchId("");
    setUserId("");
    setRecentes(null);
    setPreview(null);
  };

  async function loadPreview(id: string) {
    setBusy("preview");
    try {
      setPreview(await api<Preview>(`${base}/matches/preview`, { method: "POST", body: { matchId: id.trim() } }));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function loadRecent() {
    if (!/^\d{17,20}$/.test(userId)) return toast.error("Escolha um jogador vinculado.");
    setBusy("recent");
    try {
      setRecentes((await api<{ partidas: Recent[] }>(`${base}/matches/recent?userId=${userId}`)).partidas);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function confirm() {
    if (!preview) return;
    setBusy("import");
    try {
      const { match } = await api<{ match: ValMatch }>(`${base}/matches/import`, { method: "POST", body: { matchId: preview.match.matchId } });
      toast.success(`Partida em ${match.mapa.nome} importada! ELO atualizado.`);
      onImported(match);
      setOpen(false);
      reset();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">
          <Download /> Importar partida
        </Button>
      </DialogTrigger>
      <DialogContent className={cn("max-h-[92dvh] gap-0 p-0", preview ? "sm:max-w-4xl" : "sm:max-w-lg")}>
        <DialogHeader className="border-b p-5">
          <DialogTitle>{preview ? `Conferir partida · ${preview.match.mapa.nome}` : "Importar partida personalizada"}</DialogTitle>
          <DialogDescription>
            {preview
              ? "Confira os times e a variação de ELO antes de confirmar."
              : "As estatísticas vêm da HenrikDev. Só partidas personalizadas (custom) contam."}
          </DialogDescription>
        </DialogHeader>

        {!preview ? (
          <Tabs defaultValue="id" className="p-5">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="id">
                <Hash /> Pelo ID
              </TabsTrigger>
              <TabsTrigger value="recentes">
                <History /> Últimas de um jogador
              </TabsTrigger>
            </TabsList>
            <TabsContent value="id" className="mt-4 grid gap-2">
              <Label htmlFor="match-id">ID da partida</Label>
              <Input
                id="match-id"
                value={matchId}
                onChange={(e) => setMatchId(e.target.value)}
                placeholder="ex.: 7e4b2c1a-..."
                className="font-mono text-xs"
                onKeyDown={(e) => e.key === "Enter" && UUID.test(matchId.trim()) && loadPreview(matchId)}
              />
              <p className="text-xs text-muted-foreground">Aparece no histórico do tracker ou nos logs do mix.</p>
              <Button className="mt-2" onClick={() => loadPreview(matchId)} disabled={!UUID.test(matchId.trim()) || !!busy}>
                {busy === "preview" ? <Loader2 className="animate-spin" /> : <Search />} Buscar partida
              </Button>
            </TabsContent>
            <TabsContent value="recentes" className="mt-4 grid gap-3">
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <UserPicker
                    selected={userId ? [userId] : []}
                    onChange={(ids) => setUserId(ids[0] ?? "")}
                    searchUrl={`${base}/membros?vinculados=1`}
                    placeholder="Escolher jogador vinculado"
                    emptyHint="Só aparecem jogadores com conta Riot vinculada."
                  />
                </div>
                <Button variant="secondary" onClick={loadRecent} disabled={!userId || !!busy}>
                  {busy === "recent" ? <Loader2 className="animate-spin" /> : <Search />}
                </Button>
              </div>
              {recentes && !recentes.length && <p className="text-sm text-muted-foreground">Nenhuma personalizada recente.</p>}
              <div className="grid gap-2">
                {recentes?.map((r) => (
                  <button
                    key={r.matchId}
                    type="button"
                    disabled={r.importada || !!r.naoConta || !!busy}
                    title={r.naoConta ?? undefined}
                    onClick={() => loadPreview(r.matchId)}
                    className="flex items-center gap-3 rounded-xl border border-border/50 bg-card/40 p-2 text-left transition-colors hover:border-primary/40 hover:bg-primary/[0.04] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {r.mapa.icone ? <img src={r.mapa.icone} alt="" className="h-10 w-20 rounded object-cover" /> : <div className="h-10 w-20 rounded bg-muted" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {r.mapa.nome} <span className="text-muted-foreground tabular-nums">· {r.placar}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {fmtDate(r.iniciadaEm, true)} · {r.jogadores} jogadores
                      </p>
                    </div>
                    {r.importada && (
                      <span className="flex items-center gap-1 text-xs text-primary">
                        <Check className="size-3.5" /> já importada
                      </span>
                    )}
                    {!r.importada && r.naoConta && (
                      <span className="flex max-w-40 items-center gap-1 text-right text-xs text-amber-400">
                        <TriangleAlert className="size-3.5 shrink-0" /> não conta
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        ) : (
          <>
            <ScrollArea className="max-h-[calc(92dvh-180px)]">
              <div className="space-y-4 p-5">
                {!preview.podeImportar && (
                  <p className="flex items-start gap-2 rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-3 text-sm text-yellow-200">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                    Só {preview.vinculados} jogador(es) vinculado(s). O mínimo configurado é {preview.minimo}. Peça para os jogadores usarem
                    /valorant vincular.
                  </p>
                )}
                <MatchTeams match={preview.match} compact />
              </div>
            </ScrollArea>
            <DialogFooter className="border-t p-4">
              <Button variant="ghost" onClick={() => setPreview(null)} disabled={!!busy}>
                <ArrowLeft /> Voltar
              </Button>
              <Button onClick={confirm} disabled={!preview.podeImportar || !!busy}>
                {busy === "import" ? <Loader2 className="animate-spin" /> : <Check />} Confirmar e aplicar ELO
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
