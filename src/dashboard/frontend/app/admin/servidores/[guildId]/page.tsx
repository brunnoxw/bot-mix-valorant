"use client";

import { ArrowLeft, CalendarPlus, CirclePause, DoorOpen, ExternalLink, Globe, Loader2, Play, ShieldCheck, StickyNote } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { GuildStatusBadge } from "@/components/admin/guild-status";
import { EmptyState } from "@/components/dashboard/page-header";
import { moduleIcon } from "@/components/shell/nav";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import { fmtDate, timeAgo } from "@/lib/audit";
import { initials } from "@/lib/discord";
import type { AdminGuild, ModuleManifest } from "@/lib/types";
import { cn } from "@/lib/utils";

type Res = {
  servidor: AdminGuild;
  modulos: ModuleManifest[];
  grupos: { id: string; name: string; color: string; membros: number; global: boolean; permissions: string[] }[];
};

const PRAZOS = [
  [7, "7 dias"],
  [30, "30 dias"],
  [90, "90 dias"],
  [365, "1 ano"],
  [0, "Sem expiração"],
] as const;

export default function AdminServidor() {
  const { guildId } = useParams<{ guildId: string }>();
  const router = useRouter();
  const { refresh } = useAuth();
  const { data, setData, loading, error } = useApi<Res>(`/api/admin/servidores/${guildId}`);
  const [dias, setDias] = useState<number>(30);
  const [custom, setCustom] = useState("");
  const [notas, setNotas] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (data) setNotas(data.servidor.notas ?? "");
  }, [data]);

  if (error) return <EmptyState icon={Globe} title={error.message} />;
  if (loading || !data) return <Skeleton className="h-[560px] rounded-2xl" />;
  const g = data.servidor;
  const prazo = custom ? Math.max(0, Number(custom) || 0) : dias;

  async function patch(body: object, ok: string, key: string) {
    setBusy(key);
    try {
      const r = await api<{ servidor: AdminGuild }>(`/api/admin/servidores/${guildId}`, { method: "PATCH", body });
      setData((d) => (d ? { ...d, servidor: r.servidor } : d));
      toast.success(ok);
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function sair() {
    setBusy("sair");
    try {
      await api(`/api/admin/servidores/${guildId}/sair`, { method: "POST" });
      toast.success(`O bot saiu de ${g.name}.`);
      router.push("/admin/servidores");
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(null);
    }
  }

  const ativo = g.status === "ativo";

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
        <Link href="/admin/servidores">
          <ArrowLeft /> Servidores
        </Link>
      </Button>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar className="size-16 rounded-2xl ring-1 ring-border">
          <AvatarImage src={g.icon ?? undefined} alt="" />
          <AvatarFallback className="rounded-2xl text-lg">{initials(g.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate pt-1 text-4xl font-display uppercase leading-none tracking-wide">{g.name}</h1>
            <GuildStatusBadge status={g.status} />
            {!g.presente && <span className="text-xs text-muted-foreground">(o bot não está mais lá)</span>}
          </div>
          <p className="text-sm text-muted-foreground">
            {g.memberCount.toLocaleString("pt-BR")} membros · entrou {timeAgo(g.entrouEm)} · ID {g.id}
          </p>
        </div>
        {ativo && g.presente && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/dashboard/${g.id}`}>
              <ExternalLink /> Abrir painel do servidor
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4 text-primary" /> Autorização
            </CardTitle>
            <CardDescription>
              {ativo
                ? g.expiraEm
                  ? `Ativo até ${fmtDate(g.expiraEm, true)} · faltam ${g.diasRestantes} dia(s).`
                  : "Ativo sem data de expiração."
                : g.status === "pendente"
                  ? "O bot está inativo aqui até você autorizar."
                  : g.status === "expirado"
                    ? `Expirou em ${fmtDate(g.expiraEm, true)}. Os comandos foram removidos.`
                    : "Suspenso manualmente. Os comandos foram removidos."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium">{ativo ? "Adicionar tempo" : "Autorizar por"}</p>
              <div className="flex flex-wrap gap-2">
                {PRAZOS.map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      setDias(v);
                      setCustom("");
                    }}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-sm transition-colors",
                      !custom && dias === v ? "border-primary/40 bg-primary/[0.07] shadow-[0_0_18px] shadow-primary/10 text-primary" : "hover:bg-primary/[0.05]"
                    )}
                  >
                    {l}
                  </button>
                ))}
                <div className="flex items-center gap-1.5">
                  <Input value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Outro" className="h-8 w-20" inputMode="numeric" />
                  <span className="text-xs text-muted-foreground">dias</span>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {prazo === 0
                  ? "Fica ativo até você suspender."
                  : ativo
                    ? `Nova data: ${fmtDate(new Date(Math.max(Date.now(), g.expiraEm ? new Date(g.expiraEm).getTime() : 0) + prazo * 864e5).toISOString())}`
                    : `Expira em ${fmtDate(new Date(Date.now() + prazo * 864e5).toISOString())}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {ativo ? (
                <>
                  <Button onClick={() => patch({ acao: "renovar", dias: prazo }, "Autorização renovada.", "renovar")} disabled={!!busy || !g.presente}>
                    {busy === "renovar" ? <Loader2 className="animate-spin" /> : <CalendarPlus />} {prazo ? `Renovar +${prazo} dias` : "Remover expiração"}
                  </Button>
                  <Button variant="outline" onClick={() => patch({ acao: "suspender" }, "Servidor suspenso.", "suspender")} disabled={!!busy}>
                    {busy === "suspender" ? <Loader2 className="animate-spin" /> : <CirclePause />} Suspender
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => patch({ acao: g.status === "pendente" ? "autorizar" : "reativar", dias: prazo }, "Servidor autorizado! Comandos sincronizados.", "autorizar")}
                  disabled={!!busy || !g.presente}
                >
                  {busy === "autorizar" ? <Loader2 className="animate-spin" /> : <Play />} {g.status === "pendente" ? "Autorizar" : "Reativar"}
                </Button>
              )}
              {g.presente && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" className="text-destructive hover:text-destructive" disabled={!!busy}>
                      <DoorOpen /> Tirar o bot
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Tirar o bot de {g.name}?</AlertDialogTitle>
                      <AlertDialogDescription>O bot sai do servidor e ele fica como suspenso. Os dados (ranking, partidas) continuam salvos caso ele volte.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={sair} className="bg-destructive text-white hover:bg-destructive/90">
                        Sair do servidor
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Sistemas</CardTitle>
            <CardDescription>Ligue o que este servidor pode usar. Os comandos aparecem/somem na hora.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.modulos.map((m) => {
              const Icon = moduleIcon(m.icone);
              const on = !!g.modulos[m.slug];
              return (
                <div key={m.slug} className="flex items-center gap-3 rounded-lg border p-3">
                  <div className="rounded-lg p-2" style={{ background: `${m.cor}1f`, color: m.cor }}>
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{m.nome}</p>
                    <p className="text-xs text-muted-foreground">{m.descricao}</p>
                  </div>
                  <Switch
                    checked={on}
                    disabled={busy === `mod-${m.slug}`}
                    onCheckedChange={(v) => patch({ modulos: { [m.slug]: v } }, `${m.nome} ${v ? "ligado" : "desligado"}.`, `mod-${m.slug}`)}
                    aria-label={`Ligar ${m.nome}`}
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4 text-primary" /> Quem tem acesso ao painel
            </CardTitle>
            <CardDescription>Grupos que valem para este servidor (ou para todos).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {!data.grupos.length && <p className="text-sm text-muted-foreground">Só você (dono). Crie um grupo em Acessos para liberar outras pessoas.</p>}
            {data.grupos.map((gr) => (
              <div key={gr.id} className="flex items-center gap-3 rounded-lg border p-2.5">
                <span className="size-2.5 rounded-full" style={{ background: gr.color }} />
                <span className="flex-1 truncate text-sm font-medium">{gr.name}</span>
                <span className="text-xs text-muted-foreground">
                  {gr.membros} membro(s){gr.global && " · todos os servidores"}
                </span>
              </div>
            ))}
            <Button asChild variant="outline" size="sm" className="mt-1">
              <Link href="/admin/acessos">Gerenciar acessos</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <StickyNote className="size-4 text-primary" /> Notas internas
            </CardTitle>
            <CardDescription>Só você vê. Ex.: contato do dono, valor combinado.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Textarea rows={4} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
            <Button size="sm" variant="secondary" disabled={notas === (g.notas ?? "") || !!busy} onClick={() => patch({ notas }, "Notas salvas.", "notas")}>
              {busy === "notas" && <Loader2 className="animate-spin" />} Salvar notas
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
