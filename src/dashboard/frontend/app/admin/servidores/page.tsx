"use client";

import { ChevronRight, Copy, Search, Server, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { GuildStatusBadge } from "@/components/admin/guild-status";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { moduleIcon } from "@/components/shell/nav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { fmtDate, timeAgo } from "@/lib/audit";
import { initials } from "@/lib/discord";
import type { AdminGuild, GuildStatus, ModuleManifest } from "@/lib/types";
import { cn } from "@/lib/utils";

type Res = { servidores: AdminGuild[]; modulos: ModuleManifest[] };
const FILTROS: ["todos" | GuildStatus | "fora", string][] = [
  ["todos", "Todos"],
  ["pendente", "Pendentes"],
  ["ativo", "Ativos"],
  ["expirado", "Expirados"],
  ["suspenso", "Suspensos"],
  ["fora", "Bot saiu"],
];

export default function AdminServidores() {
  const { data, loading } = useApi<Res>("/api/admin/servidores");
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number][0]>("todos");
  const [q, setQ] = useState("");

  const lista = useMemo(() => {
    const all = data?.servidores ?? [];
    return all.filter((g) => {
      if (filtro === "fora") return !g.presente;
      if (filtro !== "todos" && (g.status !== filtro || !g.presente)) return false;
      if (filtro === "todos" && !g.presente) return false;
      return !q || g.name.toLowerCase().includes(q.toLowerCase()) || g.id === q;
    });
  }, [data, filtro, q]);

  const contagem = (f: string) =>
    (data?.servidores ?? []).filter((g) => (f === "fora" ? !g.presente : f === "todos" ? g.presente : g.presente && g.status === f)).length;

  async function convite() {
    const { url } = await api<{ url: string }>("/api/admin/servidores/convite");
    await navigator.clipboard.writeText(url);
    toast.success("Link de convite copiado! O servidor entra como pendente.");
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin · Bot" icon={Server}
        title="Servidores"
        description="Autorize servidores, defina por quanto tempo e quais sistemas ficam ligados."
        actions={
          <Button size="sm" onClick={convite}>
            <UserPlus /> Copiar convite do bot
          </Button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={filtro} onValueChange={(v) => setFiltro(v as typeof filtro)} className="max-w-full overflow-x-auto">
          <TabsList>
            {FILTROS.map(([v, l]) => (
              <TabsTrigger key={v} value={v} className="gap-1.5">
                {l}
                <span className="rounded-full bg-muted px-1.5 text-[10px] tabular-nums">{contagem(v)}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative w-full lg:w-64">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou ID" className="pl-8" />
        </div>
      </div>

      {loading && !data ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : !lista.length ? (
        <EmptyState icon={Server} title="Nenhum servidor aqui" description="Use o convite acima para adicionar o bot. Ele entra como pendente até você autorizar." />
      ) : (
        <div className="divide-y divide-border/40 overflow-hidden rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm">
          {lista.map((g) => (
            <Link key={g.id} href={`/admin/servidores/${g.id}`} className={cn("group flex items-center gap-4 p-4 transition-colors hover:bg-primary/[0.04]", !g.presente && "opacity-60")}>
              <Avatar className="size-11 rounded-xl ring-1 ring-border">
                <AvatarImage src={g.icon ?? undefined} alt="" />
                <AvatarFallback className="rounded-xl">{initials(g.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-medium">{g.name}</p>
                  <GuildStatusBadge status={g.status} />
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {g.memberCount.toLocaleString("pt-BR")} membros ·{" "}
                  {g.status === "pendente"
                    ? `entrou ${timeAgo(g.entrouEm)}`
                    : g.status === "ativo"
                      ? g.expiraEm
                        ? `expira em ${fmtDate(g.expiraEm)} (${g.diasRestantes} dia(s))`
                        : "sem expiração"
                      : g.expiraEm
                        ? `expirou em ${fmtDate(g.expiraEm)}`
                        : "—"}
                </p>
              </div>
              <div className="hidden items-center gap-1.5 sm:flex">
                {(data?.modulos ?? []).map((m) => {
                  const Icon = moduleIcon(m.icone);
                  const on = !!g.modulos[m.slug];
                  return (
                    <span
                      key={m.slug}
                      title={`${m.nome}: ${on ? "ligado" : "desligado"}`}
                      className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs", !on && "opacity-40")}
                      style={on ? { borderColor: `${m.cor}66`, color: m.cor } : undefined}
                    >
                      <Icon className="size-3" /> {m.nome}
                    </span>
                  );
                })}
              </div>
              <button
                type="button"
                title="Copiar ID"
                onClick={(e) => {
                  e.preventDefault();
                  navigator.clipboard.writeText(g.id).then(() => toast.success("ID copiado"));
                }}
                className="hidden rounded-md p-1.5 text-muted-foreground hover:bg-primary/[0.08] hover:text-foreground md:block"
              >
                <Copy className="size-3.5" />
              </button>
              <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
