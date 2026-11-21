"use client";

import { CircleAlert, CircleCheck, ExternalLink, KeyRound, Loader2, Lock, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/dashboard/form-fields";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/audit";
import type { BotSettings, HenrikStatus } from "@/lib/types";

type Teste = {
  ok: boolean;
  ms: number;
  conta: { nome: string; tag: string; regiao: string; nivel: number; card: string | null };
  rank: { tierNome: string; rr: number; icone: string } | null;
};

const REGIOES = [
  ["br", "Brasil"],
  ["latam", "LATAM"],
  ["na", "América do Norte"],
  ["eu", "Europa"],
  ["ap", "Ásia-Pacífico"],
  ["kr", "Coreia"],
] as const;

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export default function IntegracoesPage() {
  const cfg = useApi<BotSettings>("/api/admin/configuracoes");
  const status = useApi<HenrikStatus>("/api/admin/integracoes/henrik/status");
  const [chave, setChave] = useState("");
  const [riotId, setRiotId] = useState("");
  const [teste, setTeste] = useState<Teste | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  if (!cfg.data) return <Skeleton className="h-[500px] rounded-xl" />;
  const h = cfg.data.integracoes.henrik;
  const s = status.data;

  async function salvarChave(valor: string | null) {
    setBusy("chave");
    try {
      cfg.setData(await api<BotSettings>("/api/admin/integracoes/henrik/chave", { method: "PUT", body: { chave: valor } }));
      setChave("");
      toast.success(valor ? "Chave salva (criptografada)." : "Chave removida.");
      status.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function testar() {
    setBusy("teste");
    setTeste(null);
    try {
      const r = await api<Teste & { status: HenrikStatus }>("/api/admin/integracoes/henrik/testar", { method: "POST", body: { riotId } });
      setTeste(r);
      status.setData(r.status);
    } catch (e) {
      toast.error(errorMessage(e));
      status.reload();
    } finally {
      setBusy(null);
    }
  }

  async function regiao(v: string) {
    try {
      cfg.setData(await api<BotSettings>("/api/admin/configuracoes", { method: "PUT", body: { integracoes: { henrik: { regiaoPadrao: v } } } }));
      toast.success("Região padrão salva.");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const usado = s?.limite && s.restante != null ? Math.round(((s.limite - s.restante) / s.limite) * 100) : null;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin · Sistema" icon={KeyRound} title="Integrações" description="APIs externas usadas pelos sistemas do bot." />

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              HenrikDev <Badge variant="secondary">Valorant</Badge>
            </CardTitle>
            <CardDescription className="mt-1">Contas Riot, rank (MMR) e estatísticas de partidas personalizadas.</CardDescription>
          </div>
          {h.chave ? (
            <span className="flex shrink-0 items-center gap-1.5 text-sm text-primary">
              <CircleCheck className="size-4" /> Conectada
            </span>
          ) : (
            <span className="flex shrink-0 items-center gap-1.5 text-sm text-yellow-300">
              <CircleAlert className="size-4" /> Sem chave
            </span>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Chave da API" htmlFor="chave" hint={h.origem === "env" ? "Vem da variável HENRIK_API_KEY (tem prioridade)." : "Salva criptografada (AES-256-GCM) no banco. Nunca volta para o navegador."}>
              {h.chave && (
                <div className="mb-2 flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 font-mono text-sm">
                  <Lock className="size-3.5 text-muted-foreground" /> {h.chave}
                  <Badge variant="outline" className="ml-auto">
                    {h.origem === "env" ? "env" : "painel"}
                  </Badge>
                </div>
              )}
              {h.origem !== "env" &&
                (h.podeSalvar ? (
                  <div className="flex gap-2">
                    <Input id="chave" type="password" autoComplete="off" value={chave} onChange={(e) => setChave(e.target.value)} placeholder={h.chave ? "Trocar chave" : "HDEV-..."} />
                    <Button onClick={() => salvarChave(chave.trim())} disabled={chave.trim().length < 10 || busy === "chave"}>
                      {busy === "chave" ? <Loader2 className="animate-spin" /> : <KeyRound />} Salvar
                    </Button>
                    {h.chave && (
                      <Button variant="ghost" size="icon" className="text-destructive" aria-label="Remover chave" onClick={() => salvarChave(null)} disabled={busy === "chave"}>
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="rounded-md border border-yellow-500/40 bg-yellow-500/10 p-2 text-xs text-yellow-200">
                    Defina ENCRYPTION_KEY na env para salvar a chave pelo painel, ou use HENRIK_API_KEY.
                  </p>
                ))}
              <a href="https://api.henrikdev.xyz/dashboard/" target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                Gerar uma chave <ExternalLink className="size-3" />
              </a>
            </Field>
            <Field label="Região padrão" htmlFor="reg" hint="Usada por servidores novos. Cada servidor pode trocar na config do Valorant.">
              <Select value={h.regiaoPadrao} onValueChange={regiao}>
                <SelectTrigger id="reg" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REGIOES.map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">Uso (desde que o bot ligou)</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Metric label="Requisições" value={s?.requisicoes ?? "—"} />
              <Metric label="Do cache" value={s?.cacheHits ?? "—"} />
              <Metric label="Erros" value={s?.erros ?? "—"} />
              <Metric label="Restante" value={s?.restante != null ? `${s.restante}/${s.limite ?? "?"}` : "—"} />
            </div>
            {usado != null && <Progress value={usado} className="mt-3 h-1.5" aria-label="Uso do limite" />}
            {s?.pausadaAte && <p className="mt-2 text-xs text-yellow-300">Chamadas pausadas por instabilidade até {new Date(s.pausadaAte).toLocaleTimeString("pt-BR")}.</p>}
            {s?.ultimoErro && (
              <p className="mt-2 text-xs text-muted-foreground">
                Último erro {timeAgo(s.ultimoErro.at)}: {s.ultimoErro.message}
              </p>
            )}
          </div>

          <div className="rounded-xl border p-4">
            <p className="mb-2 text-sm font-medium">Testar conexão</p>
            <div className="flex gap-2">
              <Input value={riotId} onChange={(e) => setRiotId(e.target.value)} placeholder="Nome#TAG" maxLength={22} onKeyDown={(e) => e.key === "Enter" && riotId.includes("#") && testar()} />
              <Button variant="secondary" onClick={testar} disabled={!riotId.includes("#") || busy === "teste" || !h.chave}>
                {busy === "teste" ? <Loader2 className="animate-spin" /> : <Search />} Buscar
              </Button>
            </div>
            {teste && (
              <div className="relative mt-3 overflow-hidden rounded-lg border">
                {teste.conta.card && <img src={teste.conta.card} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
                <div className="relative flex items-center gap-3 bg-gradient-to-r from-card to-card/40 p-3">
                  {teste.rank && <img src={teste.rank.icone} alt={teste.rank.tierNome} className="size-10" />}
                  <div>
                    <p className="font-semibold">
                      {teste.conta.nome}#{teste.conta.tag}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {teste.rank ? `${teste.rank.tierNome} · ${teste.rank.rr} RR` : "Sem rank"} · nível {teste.conta.nivel} · {teste.conta.regiao?.toUpperCase()} · {teste.ms}ms
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
