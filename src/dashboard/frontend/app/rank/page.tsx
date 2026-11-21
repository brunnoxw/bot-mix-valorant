"use client";

import { Globe, Loader2, Lock, LogIn, Search, Server, Trophy } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { corte, MEDALHAS, PubError, pub, SeletorTemporada, type TemporadaOpc, TopoPublico, TrianguloAto, useSessao } from "@/components/publico/comum";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/discord";
import { cn } from "@/lib/utils";

type Servidor = { id: string; nome: string; icone: string | null; membros: number; publico: boolean; jogo: boolean; temporada: { numero: number; nome: string }; cor: string };
type Linha = {
  posicao: number;
  userId: string;
  nome: string;
  avatar: string | null;
  riot: string | null;
  rank: { tier: number; nome: string; icone: string; cor: string } | null;
  elo: number;
  partidas: number;
  vitorias: number;
  derrotas: number;
  winrate: number;
  kd: number;
  acs: number;
};
type Ranking = {
  servidor: { id: string; nome: string; icone: string | null; publico: boolean; cor: string };
  temporadas: TemporadaOpc[];
  temporada: number;
  by: string;
  label: string;
  rows: Linha[];
  eu: Linha | null;
};

const ORDENS: [string, string][] = [
  ["elo", "ELO"],
  ["vitorias", "Vitórias"],
  ["kd", "K/D"],
  ["acs", "ACS"],
  ["winrate", "Winrate"],
];
const valorDe = (r: Linha, by: string) => ({ elo: r.elo, vitorias: r.vitorias, kd: Number(r.kd ?? 0).toFixed(2), acs: r.acs, winrate: `${r.winrate}%` })[by] ?? r.elo;

function Pessoa({ r, size = "size-10" }: { r: Linha; size?: string }) {
  return (
    <Avatar className={cn(size, "rounded-none ring-1 ring-foreground/15")} style={corte(6)}>
      <AvatarImage src={r.avatar ?? undefined} alt="" className="object-cover" />
      <AvatarFallback className="rounded-none text-[10px]">{initials(r.nome)}</AvatarFallback>
    </Avatar>
  );
}

function Podio({ rows, by, label, eu }: { rows: Linha[]; by: string; label: string; eu?: string }) {
  const ordem = [rows[1], rows[0], rows[2]];
  return (
    <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
      {ordem.map((r, slot) => {
        const idx = slot === 1 ? 0 : slot === 0 ? 1 : 2;
        const cor = MEDALHAS[idx];
        if (!r) return <div key={`vazio-${idx}`} className="h-40 border border-dashed border-foreground/10" style={corte()} />;
        return (
          <div
            key={r.userId}
            className={cn("relative flex flex-col items-center overflow-hidden border-t-4 bg-card/60 px-2 text-center", idx === 0 ? "pt-8 pb-7 sm:pt-10" : "pt-6 pb-5", eu === r.userId && "ring-2 ring-primary")}
            style={{ ...corte(18), borderTopColor: cor, background: `linear-gradient(180deg, ${cor}22, transparent 70%)` }}
          >
            <span className="absolute top-2 left-3 font-display text-3xl leading-none sm:text-4xl" style={{ color: cor }}>
              #{idx + 1}
            </span>
            {r.rank && <img src={r.rank.icone} alt={r.rank.nome} title={r.rank.nome} className="absolute top-2 right-2 size-7 sm:size-9" />}
            <Pessoa r={r} size={idx === 0 ? "size-20 sm:size-24" : "size-16 sm:size-20"} />
            <p className="mt-3 line-clamp-1 font-display text-2xl leading-none tracking-wide uppercase sm:text-3xl">{r.nome}</p>
            <p className="line-clamp-1 text-xs text-foreground/50">{r.riot ?? " "}</p>
            <p className={cn("mt-2 font-display leading-none", idx === 0 ? "text-5xl sm:text-6xl" : "text-4xl sm:text-5xl")} style={{ color: idx === 0 ? "var(--color-primary)" : undefined }}>
              {valorDe(r, by)}
            </p>
            <p className="text-[10px] font-bold tracking-[0.2em] text-foreground/45 uppercase">
              {label} · {r.winrate}% WR
            </p>
          </div>
        );
      })}
    </div>
  );
}

function RankConteudo() {
  const sessao = useSessao();
  const router = useRouter();
  const params = useSearchParams();
  const [servidores, setServidores] = useState<Servidor[] | null>(null);
  const [dados, setDados] = useState<Ranking | null>(null);
  const [erro, setErro] = useState<PubError | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [busca, setBusca] = useState("");
  const sel = params.get("s") ?? servidores?.[0]?.id ?? null;
  const temporada = Number(params.get("t")) || null;
  const by = params.get("by") ?? "elo";

  const ir = (patch: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) v == null ? q.delete(k) : q.set(k, v);
    router.replace(`/rank?${q.toString()}`, { scroll: false });
  };

  useEffect(() => {
    pub<{ servidores: Servidor[] }>("/api/publico/valorant/servidores")
      .then((r) => setServidores(r.servidores))
      .catch(() => setServidores([]));
  }, []);

  useEffect(() => {
    if (!sel) return;
    let cancel = false;
    setCarregando(true);
    setErro(null);
    const q = new URLSearchParams({ by });
    if (temporada) q.set("temporada", String(temporada));
    pub<Ranking>(`/api/publico/valorant/servidores/${sel}/ranking?${q}`)
      .then((r) => !cancel && setDados(r))
      .catch((e) => {
        if (cancel) return;
        setDados(null);
        setErro(e instanceof PubError ? e : new PubError(500, "Algo deu errado."));
      })
      .finally(() => !cancel && setCarregando(false));
    return () => {
      cancel = true;
    };
  }, [sel, temporada, by]);

  const servidorAtual = servidores?.find((s) => s.id === sel);
  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!dados) return [];
    return q ? dados.rows.filter((r) => r.nome.toLowerCase().includes(q) || (r.riot ?? "").toLowerCase().includes(q)) : dados.rows;
  }, [dados, busca]);
  const cor = dados?.servidor.cor ?? servidorAtual?.cor ?? "#FF4655";
  const temporadas = (dados?.temporadas ?? []).map((t) => ({ ...t, cheios: t.numero === dados?.temporada && dados?.eu ? dados.eu.vitorias : 0 }));

  return (
    <div className="relative min-h-dvh bg-background">
      <TopoPublico sessao={sessao} />
      <div className="val-stripes pointer-events-none absolute inset-x-0 top-16 h-[420px] opacity-60" />

      <main className="relative mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="mb-2 flex items-center gap-3 font-display text-xl tracking-[0.3em] text-primary uppercase">
              <span className="h-px w-10 bg-primary" /> Ranking da temporada
            </p>
            <h1 className="flex items-center gap-4 font-display text-6xl leading-[0.85] uppercase sm:text-7xl">
              {servidorAtual?.icone && <img src={servidorAtual.icone} alt="" className="size-14 sm:size-16" style={corte(10)} />}
              <span className="line-clamp-1">{servidorAtual?.nome ?? "Ranking"}</span>
            </h1>
            {servidorAtual && (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold tracking-[0.18em] text-foreground/55 uppercase">
                {servidorAtual.publico ? (
                  <span className="flex items-center gap-1">
                    <Globe className="size-3.5" /> Público
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-amber-300">
                    <Lock className="size-3.5" /> Privado · você vê porque joga aqui
                  </span>
                )}
                {servidorAtual.jogo && <span className="bg-primary/15 px-2 py-0.5 text-primary">você joga aqui</span>}
              </p>
            )}
          </div>
          {servidores && servidores.length > 0 && (
            <div className="w-full max-w-sm">
              <p className="mb-1.5 text-[10px] font-bold tracking-[0.2em] text-foreground/50 uppercase">Servidor</p>
              <Select value={sel ?? undefined} onValueChange={(v) => ir({ s: v, t: null })}>
                <SelectTrigger className="h-12 w-full rounded-none border-foreground/15 bg-card/60" style={corte(10)}>
                  <SelectValue placeholder="Escolha um servidor" />
                </SelectTrigger>
                <SelectContent>
                  {servidores.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      <span className="flex items-center gap-2">
                        {s.icone ? <img src={s.icone} alt="" className="size-5 rounded" /> : <Server className="size-4" />}
                        <span className="truncate">{s.nome}</span>
                        {!s.publico && <Lock className="size-3 text-amber-300" />}
                        {s.jogo && <span className="text-[10px] text-primary">• você</span>}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {servidores === null && <Skeleton className="mt-10 h-96" />}
        {servidores && servidores.length === 0 && (
          <div className="mt-14 flex flex-col items-center gap-4 border border-foreground/10 bg-card/40 px-6 py-16 text-center" style={corte(18)}>
            <Trophy className="size-10 text-foreground/30" />
            <p className="font-display text-4xl uppercase">Nenhum ranking para mostrar</p>
            <p className="max-w-md text-sm text-foreground/55">
              {sessao === null ? "Os rankings públicos aparecem aqui. Se você joga mix num servidor com ranking privado, entre com o Discord." : "Nenhum servidor em que você joga mix tem ranking na web ainda."}
            </p>
            {sessao === null && (
              <a href="/auth/discord?volta=/rank" className="mt-2 flex items-center gap-2 bg-primary px-5 py-3 text-sm font-bold tracking-[0.18em] text-primary-foreground uppercase" style={corte(10)}>
                <LogIn className="size-4" /> Entrar com Discord
              </a>
            )}
          </div>
        )}

        {erro && (
          <div className="mt-10 flex flex-col items-center gap-3 border border-foreground/10 bg-card/40 px-6 py-14 text-center" style={corte(18)}>
            <Lock className="size-9 text-amber-300" />
            <p className="font-display text-3xl uppercase">{erro.message}</p>
            {erro.status === 401 && (
              <a href="/auth/discord?volta=/rank" className="flex items-center gap-2 bg-primary px-5 py-3 text-sm font-bold tracking-[0.18em] text-primary-foreground uppercase" style={corte(10)}>
                <LogIn className="size-4" /> Entrar com Discord
              </a>
            )}
          </div>
        )}

        {dados && (
          <div className={cn("mt-8 space-y-8 transition-opacity", carregando && "opacity-60")}>
            <section>
              <p className="mb-3 flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-foreground/50 uppercase">
                Temporada {carregando && <Loader2 className="size-3 animate-spin" />}
              </p>
              <SeletorTemporada temporadas={temporadas} valor={dados.temporada} onChange={(n) => ir({ t: String(n) })} cor={cor} />
            </section>

            {dados.eu && (
              <section className="flex flex-col gap-5 border border-primary/30 bg-primary/[0.06] p-5 sm:flex-row sm:items-center" style={corte(18)}>
                <TrianguloAto cheios={dados.eu.vitorias} linhas={4} titulo="Vitórias" valor={`${dados.eu.vitorias}`} sub={`${dados.eu.partidas} partidas`} cor={cor} className="w-32 shrink-0 self-center" />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold tracking-[0.2em] text-primary uppercase">Sua posição</p>
                  <p className="font-display text-6xl leading-none">#{dados.eu.posicao}</p>
                  <p className="text-sm text-foreground/60">
                    de {dados.rows.length} jogadores · {dados.eu.elo} ELO · {dados.eu.winrate}% de vitórias · K/D {Number(dados.eu.kd ?? 0).toFixed(2)}
                  </p>
                </div>
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1" role="tablist" aria-label="Ordenar por">
                {(dados.temporadas.find((t) => t.numero === dados.temporada)?.atual ? ORDENS : ORDENS.slice(0, 1)).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={by === k}
                    onClick={() => ir({ by: k })}
                    className={cn("px-3 py-1.5 text-xs font-bold tracking-[0.16em] uppercase transition-colors", by === k ? "bg-foreground text-background" : "bg-card/50 text-foreground/60 hover:text-foreground")}
                    style={corte(6)}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <div className="relative w-full max-w-xs">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-foreground/40" />
                <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar jogador…" className="h-10 rounded-none bg-card/50 pl-9" />
              </div>
            </div>

            {!dados.rows.length ? (
              <p className="py-16 text-center font-display text-3xl text-foreground/40 uppercase">Ninguém jogou nesta temporada ainda</p>
            ) : (
              <>
                {!busca && <Podio rows={dados.rows.slice(0, 3)} by={dados.by} label={dados.label} eu={dados.eu?.userId} />}
                <div className="overflow-hidden border border-foreground/10" style={corte(16)}>
                  <div className="grid grid-cols-[56px_1fr_80px] items-center gap-3 border-b border-foreground/10 bg-card/70 px-4 py-2.5 text-[10px] font-bold tracking-[0.2em] text-foreground/45 uppercase sm:grid-cols-[56px_1fr_120px_80px_80px_80px_90px]">
                    <span>#</span>
                    <span>Jogador</span>
                    <span className="hidden sm:block">Rank</span>
                    <span className="hidden text-right sm:block">Partidas</span>
                    <span className="hidden text-right sm:block">WR</span>
                    <span className="hidden text-right sm:block">K/D</span>
                    <span className="text-right">{dados.label}</span>
                  </div>
                  {(busca ? filtrados : filtrados.slice(3)).map((r) => {
                    const eu = dados.eu?.userId === r.userId;
                    return (
                      <div
                        key={r.userId}
                        className={cn(
                          "grid grid-cols-[56px_1fr_80px] items-center gap-3 border-b border-foreground/[0.06] px-4 py-2.5 transition-colors last:border-0 hover:bg-foreground/[0.03] sm:grid-cols-[56px_1fr_120px_80px_80px_80px_90px]",
                          eu && "bg-primary/[0.08]"
                        )}
                      >
                        <span className="font-display text-2xl leading-none" style={{ color: r.posicao <= 3 ? MEDALHAS[r.posicao - 1] : undefined }}>
                          {r.posicao}
                        </span>
                        <span className="flex min-w-0 items-center gap-3">
                          <Pessoa r={r} size="size-9" />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">
                              {r.nome} {eu && <span className="ml-1 bg-primary px-1.5 text-[10px] font-bold text-primary-foreground uppercase">você</span>}
                            </span>
                            <span className="block truncate text-xs text-foreground/45">{r.riot ?? "sem conta Riot"}</span>
                          </span>
                        </span>
                        <span className="hidden items-center gap-2 text-xs text-foreground/70 sm:flex">
                          {r.rank ? (
                            <>
                              <img src={r.rank.icone} alt="" className="size-6" />
                              <span className="truncate">{r.rank.nome}</span>
                            </>
                          ) : (
                            "—"
                          )}
                        </span>
                        <span className="hidden text-right text-sm tabular-nums text-foreground/70 sm:block">{r.partidas}</span>
                        <span className="hidden text-right text-sm tabular-nums text-foreground/70 sm:block">{r.winrate}%</span>
                        <span className="hidden text-right text-sm tabular-nums text-foreground/70 sm:block">{Number(r.kd ?? 0).toFixed(2)}</span>
                        <span className="text-right font-display text-2xl leading-none tabular-nums">{valorDe(r, dados.by)}</span>
                      </div>
                    );
                  })}
                  {busca && !filtrados.length && <p className="px-4 py-8 text-center text-sm text-foreground/50">Ninguém com esse nome.</p>}
                </div>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function RankPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <RankConteudo />
    </Suspense>
  );
}
