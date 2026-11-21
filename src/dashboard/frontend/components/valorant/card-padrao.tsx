"use client";

import { Check, ImageIcon, Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { GlassPanel } from "@/components/dashboard/kit";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import type { ValCardOpcao, ValPadrao } from "@/lib/types";
import { cn } from "@/lib/utils";

const MEDIA = "https://media.valorant-api.com/playercards";

export function CardPadrao({ atual, onSaved }: { atual?: { uuid: string; nome: string }; onSaved: (p: ValPadrao) => void }) {
  const [q, setQ] = useState("");
  const [lista, setLista] = useState<ValCardOpcao[]>([]);
  const [busy, setBusy] = useState<string | null>("busca");

  useEffect(() => {
    let cancelado = false;
    const t = setTimeout(async () => {
      setBusy("busca");
      try {
        const r = await api<{ cards: ValCardOpcao[] }>(`/api/admin/valorant/cards?q=${encodeURIComponent(q)}`, { silent: true });
        if (!cancelado) setLista(r.cards);
      } catch {
        if (!cancelado) setLista([]);
      } finally {
        if (!cancelado) setBusy(null);
      }
    }, 250);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [q]);

  async function escolher(c: ValCardOpcao) {
    setBusy(c.uuid);
    try {
      const { padrao } = await api<{ padrao: ValPadrao }>("/api/admin/valorant/card-padrao", { method: "PUT", body: { uuid: c.uuid } });
      onSaved(padrao);
      toast.success(`Background padrão: ${c.nome}`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <GlassPanel title="Background padrão" description="Card do jogo que aparece para todo mundo (perfil, ranking, mix). VIPs podem trocar o deles com /background." icon={ImageIcon}>
      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <div>
          <p className="mb-2 text-xs font-bold tracking-[0.18em] text-muted-foreground/60 uppercase">Atual</p>
          {atual ? (
            <div className="overflow-hidden rounded-xl border border-primary/40">
              <img src={`${MEDIA}/${atual.uuid}/wideart.png`} alt="" className="aspect-[452/128] w-full object-cover" />
              <p className="truncate px-3 py-2 text-sm font-medium">{atual.nome}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhum.</p>
          )}
        </div>
        <div className="min-w-0">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar card do Valorant pelo nome…" className="pl-9" />
          </div>
          {busy === "busca" && !lista.length ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Carregando cards…
            </div>
          ) : (
            <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
              {lista.map((c) => {
                const on = atual?.uuid === c.uuid;
                return (
                  <button
                    key={c.uuid}
                    type="button"
                    disabled={!!busy}
                    onClick={() => escolher(c)}
                    className={cn("group relative overflow-hidden rounded-lg border text-left transition-colors", on ? "border-primary" : "border-border/50 hover:border-primary/50")}
                  >
                    <img src={c.wide} alt="" loading="lazy" className="aspect-[452/128] w-full object-cover" />
                    <span className="block truncate px-2 py-1 text-xs">{c.nome}</span>
                    {(on || busy === c.uuid) && (
                      <span className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        {busy === c.uuid ? <Loader2 className="size-3 animate-spin" /> : <Check className="size-3" />}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </GlassPanel>
  );
}
