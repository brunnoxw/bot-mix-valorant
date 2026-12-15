"use client";

import { ArrowRight, Crown, LayoutGrid, Server } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { moduleIcon } from "@/components/shell/nav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { displayName, initials } from "@/lib/discord";

export default function EscolherServidor() {
  const { me } = useAuth();
  const router = useRouter();
  const guilds = me?.guilds ?? [];

  useEffect(() => {
    if (me && !me.isOwner && guilds.length === 1) router.replace(`/dashboard/${guilds[0].id}`);
  }, [me, guilds, router]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Painel" icon={LayoutGrid} title={`Olá, ${me ? displayName(me.user) : ""}!`} description="Escolha um servidor para gerenciar." />
      {!guilds.length ? (
        <EmptyState
          icon={Server}
          title="Nenhum servidor disponível"
          description={
            me?.isOwner
              ? "Autorize um servidor e ligue um sistema nele pelo painel admin."
              : "Você ainda não foi liberado em nenhum servidor ativo. Fale com o dono do bot."
          }
          action={
            me?.isOwner && (
              <Button asChild>
                <Link href="/admin/servidores">
                  <Crown /> Ir para o painel admin
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {guilds.map((g) => (
            <Link
              key={g.id}
              href={`/dashboard/${g.id}`}
              className="group relative overflow-hidden rounded-2xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_8px_30px_-12px_var(--neon-glow)]"
            >
              <div className="flex items-center gap-3">
                <Avatar className="size-12 rounded-xl ring-1 ring-border">
                  <AvatarImage src={g.icon ?? undefined} alt="" />
                  <AvatarFallback className="rounded-xl">{initials(g.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{g.name}</p>
                  <p className="text-xs text-muted-foreground">{g.memberCount.toLocaleString("pt-BR")} membros</p>
                </div>
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {g.modulos.length ? (
                  g.modulos.map((m) => {
                    const Icon = moduleIcon(m.icone);
                    return (
                      <span key={m.slug} className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: `${m.cor}55`, color: m.cor }}>
                        <Icon className="size-3" /> {m.nome}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-xs text-muted-foreground">Nenhum sistema ligado</span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
