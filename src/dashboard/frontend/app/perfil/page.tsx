"use client";

import { ExternalLink, ImageIcon, Lock, Swords, Trophy, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { corte, MEDALHAS, pub, SeletorTemporada, TopoPublico, TrianguloAto, useSessao } from "@/components/publico/comum";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { avatarUrl, initials } from "@/lib/discord";
import { cn } from "@/lib/utils";

type Jogador = { posicao: number; elo: number; partidas: number; vitorias: number; derrotas: number; winrate: number; kd: number; acs: number; hs: number; mvps: number; riot: string | null };
type Temp = { numero: number; nome: string; encerradaEm: string; posicao: number | null; total: number; elo: number | null; partidas: number; vitorias: number };
type Partida = { id: string; mapa: string; splash: string | null; data: string; venceu: boolean | null; placar: number[] | null; kda: string | null; acs: number | null; agente: string | null; delta: number | null };
type ServidorEu = {
  servidor: { id: string; nome: string; icone: string | null; publico: boolean; cor: string };
  temporada: { numero: number; nome: string };
  posicao: number | null;
  total: number;
  jogador: Jogador;
  agentes: { nome: string; icone: string; partidas: number; winrate: number; acs: number }[];
  partidas: Partida[];
  temporadas: Temp[];
};
type Eu = {
  usuario: { id: string; username: string; globalName: string | null; avatar: string | null };
  staff: boolean;
  riot: { nome: string; tag: string; rank: { tier: number; nome: string; icone: string; cor: string } } | null;
  servidores: ServidorEu[];
};

function Numero({ label, valor, sub, destaque }: { label: string; valor: string | number; sub?: string; destaque?: boolean }) {
  return (
    <div className="border border-foreground/10 bg-card/50 px-4 py-3" style={corte(10)}>
      <p className="text-[10px] font-bold tracking-[0.2em] text-foreground/45 uppercase">{label}</p>
      <p className={cn("font-display text-4xl leading-none", destaque && "text-primary")}>{valor}</p>
      {sub && <p className="text-[11px] text-foreground/45">{sub}</p>}
    </div>
  );
}

function CartaoServidor({ s, onCard }: { s: ServidorEu; onCard: () => void }) {
  const [temp, setTemp] = useState(s.temporada.numero);
  const atual = temp === s.temporada.numero;
  const passada = s.temporadas.find((t) => t.numero === temp);
  const opcoes = [
    { numero: s.temporada.numero, nome: s.temporada.nome, atual: true, cheios: s.jogador.vitorias, detalhe: s.posicao ? `#${s.posicao}` : "sem partidas" },
    ...s.temporadas.map((t) => ({ numero: t.numero, nome: t.nome, atual: false, encerradaEm: t.encerradaEm, cheios: t.vitorias, detalhe: t.posicao ? `#${t.posicao} de ${t.total}` : "não jogou" })),
  ];
  const j = s.jogador;
  const pos = atual ? s.posicao : (passada?.posicao ?? null);
  return (
    <section className="overflow-hidden border border-foreground/10 bg-card/40" style={corte(20)}>
      <div className="relative flex flex-wrap items-center gap-4 border-b border-foreground/10 px-5 py-4" style={{ background: `linear-gradient(90deg, ${s.servidor.cor}26, transparent 60%)` }}>
        {s.servidor.icone ? <img src={s.servidor.icone} alt="" className="size-12" style={corte(8)} /> : <span className="flex size-12 items-center justify-center bg-foreground/10 font-display text-xl">{initials(s.servidor.nome)}</span>}
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-3xl leading-none uppercase">{s.servidor.nome}</h2>
          <p className="flex items-center gap-2 text-xs text-foreground/50">
            {s.servidor.publico ? "Ranking público" : (
              <>
                <Lock className="size-3" /> Ranking privado
              </>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onCard} className="flex items-center gap-1.5 border border-foreground/15 px-3 py-2 text-xs font-bold tracking-[0.14em] uppercase hover:bg-foreground/5" style={corte(8)}>
            <ImageIcon className="size-4" /> Meu card
          </button>
          <Link href={`/rank?s=${s.servidor.id}`} className="flex items-center gap-1.5 bg-primary px-3 py-2 text-xs font-bold tracking-[0.14em] text-primary-foreground uppercase hover:bg-primary/90" style={corte(8)}>
            <Trophy className="size-4" /> Ranking
          </Link>
        </div>
      </div>

      <div className="space-y-6 p-5">
        <SeletorTemporada temporadas={opcoes} valor={temp} onChange={setTemp} cor={s.servidor.cor} />

        <div className="grid gap-5 lg:grid-cols-[180px_1fr]">
          <div className="flex flex-col items-center">
            <TrianguloAto
              cheios={atual ? j.vitorias : (passada?.vitorias ?? 0)}
              linhas={4}
              titulo={atual ? s.temporada.nome : (passada?.nome ?? "")}
              valor={pos ? `#${pos}` : "—"}
              sub={atual ? `de ${s.total} jogadores` : passada ? `de ${passada.total} jogadores` : ""}
              cor={pos && pos <= 3 ? MEDALHAS[pos - 1] : s.servidor.cor}
              className="w-44"
            />
          </div>
          <div className="space-y-4">
            {atual ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                <Numero label="ELO" valor={j.elo} destaque />
                <Numero label="Partidas" valor={j.partidas} sub={`${j.vitorias}V · ${j.derrotas}D`} />
                <Numero label="Winrate" valor={`${j.winrate}%`} />
                <Numero label="K/D" valor={Number(j.kd ?? 0).toFixed(2)} />
                <Numero label="ACS" valor={j.acs} />
                <Numero label="MVPs" valor={j.mvps ?? 0} />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Numero label="Posição final" valor={passada?.posicao ? `#${passada.posicao}` : "—"} destaque />
                <Numero label="ELO final" valor={passada?.elo ?? "—"} />
                <Numero label="Partidas" valor={passada?.partidas ?? 0} />
                <Numero label="Vitórias" valor={passada?.vitorias ?? 0} />
              </div>
            )}

            {atual && s.agentes.length > 0 && (
              <div>
                <p className="mb-2 text-[10px] font-bold tracking-[0.2em] text-foreground/45 uppercase">Agentes</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {s.agentes.map((a) => (
                    <div key={a.nome} className="flex items-center gap-3 border border-foreground/10 bg-card/50 p-2" style={corte(8)}>
                      <img src={a.icone} alt="" className="size-10 bg-foreground/5" />
                      <span className="min-w-0">
                        <span className="block truncate font-display text-xl leading-none uppercase">{a.nome}</span>
                        <span className="text-[11px] text-foreground/50">
                          {a.partidas}p · {a.winrate}% WR
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {atual && s.partidas.length > 0 && (
              <div>
                <p className="mb-2 text-[10px] font-bold tracking-[0.2em] text-foreground/45 uppercase">Últimas partidas</p>
                <div className="space-y-1.5">
                  {s.partidas.map((m) => (
                    <div key={m.id} className="relative flex items-center gap-3 overflow-hidden border border-foreground/10 bg-card/60 py-2 pr-4 pl-3" style={corte(8)}>
                      {m.splash && <img src={m.splash} alt="" className="absolute inset-y-0 left-0 h-full w-1/2 object-cover opacity-20 [mask-image:linear-gradient(90deg,black,transparent)]" />}
                      <span className={cn("relative h-10 w-1.5", m.venceu ? "bg-emerald-400" : m.venceu === false ? "bg-primary" : "bg-foreground/30")} />
                      {m.agente && <img src={m.agente} alt="" className="relative size-9" />}
                      <span className="relative min-w-0 flex-1">
                        <span className="block font-display text-xl leading-none uppercase">{m.mapa}</span>
                        <span className="text-[11px] text-foreground/50">{new Date(m.data).toLocaleDateString("pt-BR")}</span>
                      </span>
                      <span className={cn("relative font-display text-2xl", m.venceu ? "text-emerald-400" : m.venceu === false ? "text-primary" : "")}>{m.venceu ? "Vitória" : m.venceu === false ? "Derrota" : "—"}</span>
                      {m.placar && <span className="relative hidden font-display text-2xl text-foreground/70 sm:block">{m.placar.join(" : ")}</span>}
                      <span className="relative hidden w-20 text-right text-xs text-foreground/60 sm:block">
                        {m.kda}
                        <br />
                        {m.acs} ACS
                      </span>
                      {m.delta != null && <span className={cn("relative w-12 text-right font-display text-2xl", m.delta > 0 ? "text-emerald-400" : m.delta < 0 ? "text-primary" : "")}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function PerfilPage() {
  const sessao = useSessao();
  const [eu, setEu] = useState<Eu | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [card, setCard] = useState<string | null>(null);

  useEffect(() => {
    pub<Eu>("/api/publico/valorant/eu")
      .then(setEu)
      .catch((e) => {
        if (e?.status === 401) window.location.href = "/auth/discord?volta=/perfil";
        else setErro(e.message);
      });
  }, []);

  const nome = eu ? (eu.usuario.globalName ?? eu.usuario.username) : "";
  const totais = eu?.servidores.reduce((a, s) => ({ partidas: a.partidas + s.jogador.partidas, vitorias: a.vitorias + s.jogador.vitorias }), { partidas: 0, vitorias: 0 });
  const melhor = eu?.servidores.filter((s) => s.posicao).sort((a, b) => (a.posicao ?? 999) - (b.posicao ?? 999))[0];

  return (
    <div className="relative min-h-dvh bg-background">
      <TopoPublico sessao={sessao} />
      <div className="val-stripes pointer-events-none absolute inset-x-0 top-16 h-[420px] opacity-60" />
      <main className="relative mx-auto max-w-7xl space-y-8 px-4 pt-10 pb-20 sm:px-8">
        {!eu && !erro && <Skeleton className="h-72" />}
        {erro && <p className="py-20 text-center text-foreground/60">{erro}</p>}
        {eu && (
          <>
            <section className="relative overflow-hidden border border-foreground/10 bg-card/40 p-6 sm:p-8" style={corte(24)}>
              <div className="absolute top-0 right-[-10%] hidden h-full w-[40%] bg-primary/[0.1] lg:block" style={{ clipPath: "polygon(30% 0, 100% 0, 100% 100%, 0 100%)" }} />
              <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
                <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-center">
                  <Avatar className="size-28 rounded-none ring-2 ring-primary sm:size-32" style={corte(14)}>
                    <AvatarImage src={avatarUrl(eu.usuario, 256)} alt="" className="object-cover" />
                    <AvatarFallback className="rounded-none text-2xl">{initials(nome)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="flex items-center gap-3 font-display text-lg tracking-[0.3em] text-primary uppercase">
                      <span className="h-px w-8 bg-primary" /> Meu perfil
                    </p>
                    <h1 className="truncate font-display text-6xl leading-[0.85] uppercase sm:text-7xl">{nome}</h1>
                    {eu.riot ? (
                      <p className="mt-2 flex items-center gap-2 text-sm text-foreground/70">
                        <img src={eu.riot.rank.icone} alt="" className="size-7" />
                        <span className="font-semibold">
                          {eu.riot.nome}
                          {eu.riot.tag && <span className="text-foreground/40">#{eu.riot.tag}</span>}
                        </span>
                        <span className="text-foreground/40">·</span> {eu.riot.rank.nome}
                      </p>
                    ) : (
                      <p className="mt-2 text-sm text-foreground/50">Conta Riot não vinculada (use /valorant vincular no servidor).</p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="border border-foreground/15 px-3 py-1 text-xs font-bold tracking-[0.14em] uppercase" style={corte(6)}>
                        {eu.servidores.length} servidor(es)
                      </span>
                      <span className="border border-foreground/15 px-3 py-1 text-xs font-bold tracking-[0.14em] uppercase" style={corte(6)}>
                        {totais?.partidas ?? 0} partidas
                      </span>
                      <span className="border border-foreground/15 px-3 py-1 text-xs font-bold tracking-[0.14em] uppercase" style={corte(6)}>
                        {totais?.vitorias ?? 0} vitórias
                      </span>
                    </div>
                  </div>
                </div>
                {melhor && (
                  <div className="flex flex-col items-center">
                    <TrianguloAto
                      cheios={melhor.jogador.vitorias}
                      linhas={4}
                      titulo="Melhor posição"
                      valor={`#${melhor.posicao}`}
                      sub={melhor.servidor.nome.slice(0, 26)}
                      cor={melhor.posicao && melhor.posicao <= 3 ? MEDALHAS[melhor.posicao - 1] : "#FF4655"}
                      className="w-48"
                    />
                  </div>
                )}
              </div>
            </section>

            {!eu.servidores.length ? (
              <div className="flex flex-col items-center gap-3 border border-foreground/10 bg-card/40 px-6 py-16 text-center" style={corte(18)}>
                <Swords className="size-10 text-foreground/30" />
                <p className="font-display text-4xl uppercase">Você ainda não jogou mix</p>
                <p className="max-w-md text-sm text-foreground/55">Quando você entrar na fila de um mix num servidor com o bot, suas estatísticas e posições aparecem aqui.</p>
                <Link href="/rank" className="mt-2 flex items-center gap-2 border border-foreground/15 px-4 py-2 text-xs font-bold tracking-[0.16em] uppercase" style={corte(8)}>
                  <ExternalLink className="size-4" /> Ver rankings públicos
                </Link>
              </div>
            ) : (
              eu.servidores.map((s) => <CartaoServidor key={s.servidor.id} s={s} onCard={() => setCard(`/api/publico/valorant/eu/${s.servidor.id}/perfil.png`)} />)
            )}
          </>
        )}
      </main>

      {card && (
        <dialog open className="fixed inset-0 z-50 m-0 flex size-full max-h-none max-w-none items-center justify-center bg-black/85 p-4 backdrop-blur-sm" aria-label="Meu card">
          <button type="button" className="absolute top-4 right-4 text-white/70 hover:text-white" onClick={() => setCard(null)} aria-label="Fechar">
            <X className="size-6" />
          </button>
          <img src={card} alt="Seu card de perfil" className="max-h-full max-w-full shadow-2xl" />
        </dialog>
      )}
    </div>
  );
}
