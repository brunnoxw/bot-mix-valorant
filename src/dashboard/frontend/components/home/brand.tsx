"use client";

import { BarChart3, Blocks, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import type { Branding } from "@/lib/types";
import { cn } from "@/lib/utils";

const MEDIA = "https://media.valorant-api.com";
const TIERS = "03621f52-342b-cf4e-4f86-9350a49c6d04";
export const HERO_SPLASH = `${MEDIA}/maps/7eaecc1b-4337-bbf6-6ab9-04b8f06b3319/splash.png`;

export function useBranding() {
  const [b, setB] = useState<Branding | null>(null);
  useEffect(() => {
    fetch("/api/branding", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setB)
      .catch(() => {});
  }, []);
  return b;
}

export function BrandMark({ branding, className = "size-8" }: { branding: Branding | null; className?: string }) {
  if (branding?.avatar) return <img src={branding.avatar} alt="" className={cn(className, "rounded-sm ring-1 ring-primary/50")} />;
  return <LogoMark className={className} />;
}

export function HomeHeader() {
  const b = useBranding();
  return (
    <span className="flex items-center gap-3">
      <BrandMark branding={b} className="size-9" />
      {b ? (
        <span className="pt-1 font-display text-3xl leading-none tracking-wide uppercase">{b.nome}</span>
      ) : (
        <span className="h-6 w-28 animate-pulse bg-muted/60" />
      )}
    </span>
  );
}

export function HomeTitle() {
  const b = useBranding();
  return (
    <>
      <p className="mb-4 flex items-center gap-3 font-display text-xl tracking-[0.3em] text-primary uppercase">
        <span className="h-px w-10 bg-primary" /> Painel de controle
      </p>
      <h1 className="font-display text-[clamp(4.5rem,13vw,10.5rem)] leading-[0.8] tracking-tight break-words uppercase">
        {b?.nome ?? <span className="inline-block h-[0.8em] w-[4ch] animate-pulse bg-muted/40 align-top" />}
      </h1>
      <p className="mt-6 text-sm font-bold tracking-[0.28em] text-foreground/85 uppercase">Partidas personalizadas · Ranking · Estatísticas</p>
      <p className="mt-4 max-w-lg text-base leading-relaxed text-foreground/60">
        {b?.descricao || "Fila, times balanceados por ELO, resultado puxado direto da partida e cards prontos para o Discord. Tudo configurado por aqui."}
      </p>
    </>
  );
}

const PASSOS = [
  { n: "01", t: "Entre na fila", d: "Botão Participar no Discord. Só entra quem tem conta Riot vinculada." },
  { n: "02", t: "Times equilibrados", d: "Balanceamento por pontos do mix e rank oficial de cada jogador." },
  { n: "03", t: "Resultado automático", d: "O placar e as estatísticas vêm da própria partida personalizada." },
];

export function HomeSteps() {
  return (
    <div className="relative border border-foreground/15 bg-background/55 p-1 backdrop-blur-md">
      <span className="absolute -top-px -left-px size-2 bg-foreground" />
      <span className="absolute -right-px -bottom-px size-2 bg-foreground" />
      <div className="flex items-center justify-between border-b border-foreground/10 px-5 py-3">
        <span className="font-display text-xl tracking-[0.2em] uppercase">Como funciona</span>
        <span className="flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] text-success uppercase">
          <span className="size-2 animate-pulse rounded-full bg-success" /> Online
        </span>
      </div>
      <ol>
        {PASSOS.map((p) => (
          <li key={p.n} className="group flex gap-4 border-b border-foreground/10 px-5 py-4 transition-colors last:border-0 hover:bg-primary/[0.07]">
            <span className="font-display text-5xl leading-none text-primary/80 transition-colors group-hover:text-primary">{p.n}</span>
            <span>
              <span className="block pt-1 font-display text-2xl leading-none tracking-wide uppercase">{p.t}</span>
              <span className="mt-1 block text-sm text-foreground/55">{p.d}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const FAIXA = ["Mix personalizado", "Ranking por ELO", "Estatísticas da partida", "Temporadas", "Cards 16:9", "Times balanceados"];

export function HomeMarquee() {
  const metade = ["a", "b"].flatMap((r) => FAIXA.map((t) => ({ id: `${r}-${t}`, t })));
  return (
    <div className="relative overflow-hidden border-y border-primary bg-primary py-3 text-primary-foreground" aria-hidden>
      <div className="val-marquee flex w-max">
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0">
            {metade.map(({ id, t }) => (
              <span key={`${k}-${id}`} className="flex items-center gap-6 pr-6 font-display text-3xl leading-none tracking-wider whitespace-nowrap uppercase">
                {t}
                <span className="size-2 rotate-45 bg-primary-foreground/80" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const RECURSOS = [
  { icon: Blocks, t: "Sistemas por servidor", d: "Cada servidor liga só o que precisa, com validade definida pelo dono do bot." },
  { icon: BarChart3, t: "Estatísticas de verdade", d: "ELO com peso por desempenho, K/D, ACS, HS% e MVPs puxados de cada partida." },
  { icon: ShieldCheck, t: "Acesso controlado", d: "Login com Discord e grupos com permissão por sistema e por servidor." },
];

export function HomeFeatures() {
  return (
    <ul className="grid gap-5 md:grid-cols-3">
      {RECURSOS.map((f, i) => (
        <li key={f.t} className="val-cut group relative border-t-2 border-primary bg-card p-7 transition-colors hover:bg-primary/[0.05]">
          <span className="pointer-events-none absolute top-3 right-5 font-display text-7xl leading-none text-foreground/[0.06] transition-colors group-hover:text-primary/15">
            0{i + 1}
          </span>
          <f.icon className="mb-6 size-7 text-primary" />
          <h3 className="font-display text-3xl leading-none tracking-wide uppercase">{f.t}</h3>
          <p className="mt-3 text-sm leading-relaxed text-foreground/60">{f.d}</p>
        </li>
      ))}
    </ul>
  );
}

const RANKS = [
  { tier: 3, nome: "Ferro" },
  { tier: 6, nome: "Bronze" },
  { tier: 9, nome: "Prata" },
  { tier: 12, nome: "Ouro" },
  { tier: 15, nome: "Platina" },
  { tier: 18, nome: "Diamante" },
  { tier: 21, nome: "Ascendente" },
  { tier: 24, nome: "Imortal" },
  { tier: 27, nome: "Radiante" },
];

export function HomeRanks() {
  return (
    <ul className="grid grid-cols-3 gap-px bg-foreground/10 sm:grid-cols-9">
      {RANKS.map((r) => (
        <li key={r.tier} className="group flex flex-col items-center gap-2 bg-background px-2 py-6 transition-colors hover:bg-card">
          <img
            src={`${MEDIA}/competitivetiers/${TIERS}/${r.tier}/largeicon.png`}
            alt=""
            loading="lazy"
            className="size-14 object-contain transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110 sm:size-16"
          />
          <span className="font-display text-lg leading-none tracking-wider text-foreground/70 uppercase group-hover:text-foreground">{r.nome}</span>
        </li>
      ))}
    </ul>
  );
}
