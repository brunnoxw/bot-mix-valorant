"use client";

import { LayoutDashboard, LogIn, LogOut, Trophy, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { HomeHeader } from "@/components/home/brand";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { avatarUrl, initials } from "@/lib/discord";
import type { SessionUser } from "@/lib/types";
import { cn } from "@/lib/utils";

export class PubError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export async function pub<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new PubError(res.status, data?.message ?? "Algo deu errado.");
  return data as T;
}

export type Sessao = { user: SessionUser; isOwner: boolean; staff: boolean } | null;
export function useSessao() {
  const [s, setS] = useState<Sessao | undefined>(undefined);
  useEffect(() => {
    pub<NonNullable<Sessao>>("/api/me")
      .then(setS)
      .catch(() => setS(null));
  }, []);
  return s;
}

const R3 = Math.sqrt(3) / 2;
function triangulinhos(linhas: number, lado: number, topo: number, cx = 50) {
  const h = lado * R3;
  const out: string[] = [];
  for (let r = 0; r < linhas; r++) {
    const y1 = topo + r * h;
    const y2 = y1 + h;
    const x0 = cx - (r * lado) / 2;
    for (let k = 0; k <= r; k++) {
      const ax = x0 + k * lado;
      out.push(`${ax},${y1 + 0.6} ${ax - lado / 2 + 0.7},${y2 - 0.3} ${ax + lado / 2 - 0.7},${y2 - 0.3}`);
      if (k < r) out.push(`${ax + 0.7},${y1 + 0.3} ${ax + lado - 0.7},${y1 + 0.3} ${ax + lado / 2},${y2 - 0.6}`);
    }
  }
  return out;
}

export function TrianguloAto({
  cheios,
  linhas = 4,
  cor = "#5ED3C5",
  titulo,
  valor,
  sub,
  className,
  compacto,
}: {
  cheios: number;
  linhas?: number;
  cor?: string;
  titulo?: string;
  valor?: string;
  sub?: string;
  className?: string;
  compacto?: boolean;
}) {
  const tris = triangulinhos(linhas, compacto ? 15 : 10.5, compacto ? 16 : 13);
  const n = Math.max(0, Math.min(tris.length, Math.round(cheios)));
  const id = `tri-${cor.replace("#", "")}-${linhas}-${compacto ? 1 : 0}`;
  return (
    <svg viewBox="0 0 100 92" className={cn("drop-shadow-[0_6px_18px_rgba(0,0,0,0.35)]", className)} role="img" aria-label={`${titulo ?? ""} ${valor ?? ""}`}>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A4654" />
          <stop offset="1" stopColor="#151C24" />
        </linearGradient>
      </defs>
      <polygon points="50,2 98,89 2,89" fill={`url(#${id}-bg)`} stroke="rgba(236,232,225,0.55)" strokeWidth="1.2" />
      <polygon points="50,7.5 93,85.5 7,85.5" fill="none" stroke="rgba(236,232,225,0.18)" strokeWidth="0.6" />
      {tris.map((p, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: posição fixa do triângulo
        <polygon key={i} points={p} fill={i < n ? cor : "rgba(236,232,225,0.07)"} stroke={i < n ? "rgba(255,255,255,0.35)" : "rgba(236,232,225,0.12)"} strokeWidth="0.35" />
      ))}
      {!compacto && titulo && (
        <text x="50" y="62" textAnchor="middle" fontSize="4.2" letterSpacing="0.6" fill="rgba(236,232,225,0.75)" fontFamily="var(--font-body)">
          {titulo.toUpperCase()}
        </text>
      )}
      {!compacto && valor && (
        <text x="50" y="74" textAnchor="middle" fontSize="11" fill="#ECE8E1" fontFamily="var(--font-teko)" fontWeight="600" letterSpacing="0.5">
          {valor.toUpperCase()}
        </text>
      )}
      {!compacto && sub && (
        <text x="50" y="81" textAnchor="middle" fontSize="3" fill="rgba(236,232,225,0.55)" fontFamily="var(--font-body)">
          {sub}
        </text>
      )}
    </svg>
  );
}

export type TemporadaOpc = { numero: number; nome: string; atual: boolean; encerradaEm?: string | null; iniciadaEm?: string | null; cheios?: number; detalhe?: string };

const dataCurta = (d?: string | null) => (d ? new Date(d).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }) : "");

export function SeletorTemporada({ temporadas, valor, onChange, cor }: { temporadas: TemporadaOpc[]; valor: number; onChange: (n: number) => void; cor?: string }) {
  return (
    <div className="scrollbar-thin -mx-1 flex gap-3 overflow-x-auto px-1 pb-2" role="tablist" aria-label="Temporadas">
      {temporadas.map((t) => {
        const on = t.numero === valor;
        return (
          <button
            key={t.numero}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.numero)}
            className={cn(
              "group relative flex w-[150px] shrink-0 flex-col items-center gap-1 border px-3 pt-3 pb-2.5 text-center transition-colors",
              on ? "border-primary/70 bg-primary/[0.08]" : "border-foreground/10 bg-card/40 hover:border-foreground/30"
            )}
            style={{ clipPath: "polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)" }}
          >
            <TrianguloAto cheios={t.cheios ?? 0} linhas={4} compacto cor={on ? (cor ?? "#FF4655") : "#9AA5B1"} className="w-16" />
            <span className={cn("mt-1 line-clamp-1 font-display text-xl leading-none tracking-wide uppercase", on ? "text-foreground" : "text-foreground/70")}>{t.nome}</span>
            <span className="text-[10px] font-bold tracking-[0.18em] text-foreground/45 uppercase">
              {t.atual ? <span className="text-primary">● em andamento</span> : `até ${dataCurta(t.encerradaEm)}`}
            </span>
            {t.detalhe && <span className="text-[11px] text-foreground/60">{t.detalhe}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function TopoPublico({ sessao }: { sessao: Sessao | undefined }) {
  const path = usePathname();
  const link = (href: string, label: string, Icon: typeof Trophy) => (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-1.5 px-2 py-1 text-xs font-bold tracking-[0.18em] uppercase transition-colors",
        path?.startsWith(href) ? "text-primary" : "text-foreground/60 hover:text-foreground"
      )}
    >
      <Icon className="size-4" /> <span className="hidden sm:inline">{label}</span>
    </Link>
  );
  async function sair() {
    await fetch("/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
    window.location.href = "/rank";
  }
  return (
    <header className="sticky top-0 z-40 border-b border-foreground/10 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
        <HomeHeader />
        <nav className="flex items-center gap-1 sm:gap-3">
          {link("/rank", "Ranking", Trophy)}
          {sessao && link("/perfil", "Meu perfil", User)}
          {sessao?.staff && link("/dashboard", "Painel", LayoutDashboard)}
          {sessao === null && (
            <a
              href={`/auth/discord?volta=${encodeURIComponent(path ?? "/rank")}`}
              className="flex items-center gap-2 bg-primary px-3 py-2 text-xs font-bold tracking-[0.18em] text-primary-foreground uppercase hover:bg-primary/90"
              style={{ clipPath: "polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)" }}
            >
              <LogIn className="size-4" /> Entrar
            </a>
          )}
          {sessao && (
            <span className="ml-1 flex items-center gap-2 border-l border-foreground/10 pl-3">
              <Avatar className="size-8 ring-1 ring-foreground/15">
                <AvatarImage src={avatarUrl(sessao.user, 64)} alt="" />
                <AvatarFallback className="text-[10px]">{initials(sessao.user.globalName ?? sessao.user.username)}</AvatarFallback>
              </Avatar>
              <button type="button" onClick={sair} className="text-foreground/50 hover:text-foreground" title="Sair" aria-label="Sair">
                <LogOut className="size-4" />
              </button>
            </span>
          )}
        </nav>
      </div>
    </header>
  );
}

export const corte = (px = 14) => ({ clipPath: `polygon(${px}px 0, 100% 0, 100% calc(100% - ${px}px), calc(100% - ${px}px) 100%, 0 100%, 0 ${px}px)` });
export const MEDALHAS = ["#F5C451", "#C9D1D9", "#D08A4E"];
