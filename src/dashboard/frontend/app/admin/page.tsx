"use client";

import { Activity, ArrowRight, BellRing, Bot, Clock, Database, ImageUp, KeyRound, Loader2, RefreshCw, Server, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { GuildStatusBadge } from "@/components/admin/guild-status";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/auth-context";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import { auditLabel, fmtDate, timeAgo } from "@/lib/audit";
import { displayName, formatDuration, initials } from "@/lib/discord";
import type { AdminOverview, AuditEntry } from "@/lib/types";

function Health({ ok, warn, label, detail }: { ok: boolean; warn?: boolean; label: string; detail: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <p className="truncate text-xs text-muted-foreground">{detail}</p>
      </div>
      <span
        className={`flex shrink-0 items-center gap-1.5 text-xs font-medium ${ok ? (warn ? "text-yellow-300" : "text-primary") : "text-red-400"}`}
      >
        <span className={`size-2 rounded-full ${ok ? (warn ? "bg-yellow-400" : "bg-primary") : "bg-red-500"}`} />
        {ok ? (warn ? "Atenção" : "OK") : "Problema"}
      </span>
    </div>
  );
}

export default function AdminHome() {
  const { me } = useAuth();
  const { data, loading, reload } = useApi<AdminOverview>("/api/admin/geral");
  const audit = useApi<{ logs: AuditEntry[] }>("/api/admin/auditoria?limit=8");
  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    const t = setInterval(reload, 20_000);
    return () => clearInterval(t);
  }, [reload]);

  if (!data) return <Skeleton className="h-[600px] rounded-2xl" />;
  const { bot, servidores, alertas, henrik, database } = data;

  async function uploadProfileImage(file: File | undefined, kind: "avatar" | "banner") {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Selecione um arquivo de imagem.");
    if (file.size > 8 * 1024 * 1024) return toast.error("A imagem deve ter no máximo 8 MB.");
    const form = new FormData();
    form.append("file", file);
    setUploadingAvatar(true);
    try {
      await api(`/api/admin/${kind}`, { method: "POST", form });
      toast.success(kind === "avatar" ? "Foto de perfil do bot atualizada." : "Banner do bot atualizado.");
      await reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploadingAvatar(false);
      if (avatarInput.current) avatarInput.current.value = "";
      if (bannerInput.current) bannerInput.current.value = "";
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin" icon={Activity}
        title={`Olá, ${me ? displayName(me.user) : ""}!`}
        description="Tudo sobre o bot, os servidores e as integrações num lugar só."
        actions={
          <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw className={loading ? "animate-spin" : ""} /> Atualizar
          </Button>
        }
      />

      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -left-10 size-60 rounded-full bg-primary/15 blur-3xl" />
        {bot.banner && <img src={bot.banner} alt="" className="absolute inset-x-0 top-0 h-24 w-full object-cover opacity-35" />}
        <CardContent className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar className="size-16 ring-2 ring-primary/40">
            <AvatarImage src={bot.avatar ?? undefined} alt="" />
            <AvatarFallback>
              <Bot />
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-xl font-semibold">{bot.tag ?? "Conectando..."}</p>
              <Badge variant={bot.ready ? "default" : "destructive"}>{bot.ready ? "Online" : "Offline"}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Node {data.process.node} · discord.js {data.process.discordjs} · {bot.comandos} comandos · uptime {formatDuration(bot.uptimeMs)}
            </p>
          </div>
          <input ref={avatarInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={(e) => uploadProfileImage(e.target.files?.[0], "avatar")} />
          <input ref={bannerInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={(e) => uploadProfileImage(e.target.files?.[0], "banner")} />
          <Button variant="outline" size="sm" disabled={!bot.ready || uploadingAvatar} onClick={() => avatarInput.current?.click()}>
            {uploadingAvatar ? <Loader2 className="animate-spin" /> : <ImageUp />} Trocar foto
          </Button>
          <Button variant="outline" size="sm" disabled={!bot.ready || uploadingAvatar} onClick={() => bannerInput.current?.click()}>
            {uploadingAvatar ? <Loader2 className="animate-spin" /> : <ImageUp />} Trocar banner
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={Server} label="Servidores ativos" value={servidores.ativo} hint={`${bot.servidores} no total`} tone="ok" />
        <StatCard icon={BellRing} label="Pendentes" value={servidores.pendente} hint={`${servidores.expirado} expirado(s)`} tone={servidores.pendente || servidores.expirado ? "warn" : "default"} />
        <StatCard icon={Users} label="Membros" value={bot.membros.toLocaleString("pt-BR")} hint="somando os servidores" />
        <StatCard icon={Activity} label="Latência" value={bot.ping != null ? `${bot.ping}ms` : "—"} tone={bot.ping == null ? "bad" : bot.ping < 200 ? "ok" : "warn"} hint="WebSocket do Discord" />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <BellRing className="size-4 text-primary" /> Precisa da sua atenção
              </CardTitle>
              <CardDescription>Servidores pendentes, expirados ou expirando em até 3 dias.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/servidores">
                Servidores <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {!alertas.length && <p className="text-sm text-muted-foreground">Tudo em dia. Nenhum servidor esperando.</p>}
            {alertas.map((a) => (
              <Link key={a.id} href={`/admin/servidores/${a.id}`} className="flex items-center gap-3 rounded-lg border p-2.5 transition-colors hover:border-primary/40">
                <Avatar className="size-9 rounded-lg">
                  <AvatarImage src={a.icon ?? undefined} alt="" />
                  <AvatarFallback className="rounded-lg text-xs">{initials(a.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{a.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.tipo === "pendente" && `Entrou ${a.desde ? timeAgo(a.desde) : ""} · aguardando autorização`}
                    {a.tipo === "expirado" && `Expirou em ${fmtDate(a.desde)}`}
                    {a.tipo === "expirando" && `Expira em ${fmtDate(a.em, true)}`}
                  </p>
                </div>
                {a.tipo === "expirando" ? (
                  <span className="flex items-center gap-1 rounded-full border border-yellow-500/40 bg-yellow-500/10 px-2 py-0.5 text-xs text-yellow-300">
                    <Clock className="size-3" /> Expirando
                  </span>
                ) : (
                  <GuildStatusBadge status={a.tipo} />
                )}
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Saúde do sistema</CardTitle>
            <CardDescription>Atualiza a cada 20s.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Health ok={database.connected} label="Banco de dados" detail={`${database.state} · TLS: ${database.tls}`} />
            <Health
              ok={henrik.configurada}
              warn={!!henrik.pausadaAte || (henrik.restante != null && henrik.restante < 5)}
              label="HenrikDev"
              detail={henrik.configurada ? `${henrik.requisicoes} req · restante ${henrik.restante ?? "?"}/${henrik.limite ?? "?"}` : "Sem chave configurada"}
            />
            <Health ok={data.cache.emojis.ready} label="Cache de emojis" detail={`${data.cache.emojis.count} emojis`} />
            <Health ok label="Memória" detail={`${data.process.rssMb} MB (heap ${data.process.heapMb} MB)`} />
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/integracoes">
                  <KeyRound /> Integrações
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/acessos">
                  <ShieldCheck /> {data.grupos} grupo(s)
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="size-4 text-primary" /> Atividade recente
          </CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/auditoria">
              Auditoria <ArrowRight />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {!audit.data?.logs.length ? (
            <p className="text-sm text-muted-foreground">Nada por aqui ainda.</p>
          ) : (
            <ul className="divide-y">
              {audit.data.logs.map((l) => (
                <li key={l._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{l.username ?? l.userId}</span> <span className="text-muted-foreground">{auditLabel(l.action).toLowerCase()}</span>
                    {l.target && <span className="text-muted-foreground"> · {l.target}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(l.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
