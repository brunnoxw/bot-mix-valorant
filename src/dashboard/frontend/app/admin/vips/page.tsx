"use client";

import { Crown, History, Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { GlassPanel } from "@/components/dashboard/kit";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { UserPicker } from "@/components/dashboard/pickers";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import { fmtDate, timeAgo } from "@/lib/audit";
import { cn } from "@/lib/utils";

type U = { id: string; nome: string; username: string | null; avatar: string | null };
type VipRow = { userId: string; expiraEm: string | null; origem: "admin" | "compra"; concedidoPor: string | null; motivo: string; desde: string };
type LogRow = { id: string; userId: string; acao: string; origem: string; por: string | null; dias: number | null; expiraEm: string | null; motivo: string; em: string };
type Resp = { vips: VipRow[]; logs: LogRow[]; users: Record<string, U> };

const PRAZOS: [string, number | null][] = [
  ["7 dias", 7],
  ["30 dias", 30],
  ["90 dias", 90],
  ["1 ano", 365],
  ["Permanente", null],
];
const ACAO: Record<string, string> = { conceder: "Recebeu VIP", renovar: "Renovou VIP", remover: "VIP removido", expirou: "VIP expirou" };

function Pessoa({ u, id }: { u?: U; id: string | null }) {
  if (!id) return <span className="text-muted-foreground">sistema</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar className="size-6">
        <AvatarImage src={u?.avatar ?? undefined} alt="" />
        <AvatarFallback className="text-[10px]">{(u?.nome ?? id).slice(0, 2)}</AvatarFallback>
      </Avatar>
      <span className="truncate">{u?.nome ?? id}</span>
    </span>
  );
}

export default function AdminVipsPage() {
  const { data, loading, error, reload } = useApi<Resp>("/api/admin/vips");
  const [userId, setUserId] = useState<string[]>([]);
  const [dias, setDias] = useState<number | null>(30);
  const [origem, setOrigem] = useState<"admin" | "compra">("admin");
  const [motivo, setMotivo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (error) return <EmptyState icon={Crown} title={error.message} />;

  async function dar() {
    if (!userId[0]) return toast.error("Escolha um usuário.");
    setBusy("dar");
    try {
      await api("/api/admin/vips", { method: "POST", body: { userId: userId[0], dias, origem, motivo } });
      toast.success("VIP concedido.");
      setUserId([]);
      setMotivo("");
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function remover(id: string) {
    setBusy(id);
    try {
      await api(`/api/admin/vips/${id}`, { method: "DELETE" });
      toast.success("VIP removido.");
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const users = data?.users ?? {};
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin · Bot" icon={Crown} title="VIPs" description="VIP libera o /background (card do jogo no perfil, no ranking e no mix). Vale em todos os servidores." />

      <GlassPanel title="Dar VIP" description="Se a pessoa já for VIP, os dias são somados ao que resta." icon={Crown}>
        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <div className="grid gap-2">
            <Label>Usuário</Label>
            <UserPicker selected={userId} onChange={(ids) => setUserId(ids)} searchUrl="/api/admin/usuarios?todos=1" placeholder="Buscar pelo nome ou colar o ID" emptyHint="Cole o ID da conta (Discord → Modo desenvolvedor → Copiar ID)." />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="motivo">Motivo (opcional)</Label>
            <Input id="motivo" value={motivo} maxLength={200} onChange={(e) => setMotivo(e.target.value)} placeholder="ex.: sorteio, parceria, pix #123" />
          </div>
          <div className="grid gap-2">
            <Label>Prazo</Label>
            <div className="flex flex-wrap gap-2">
              {PRAZOS.map(([l, v]) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setDias(v)}
                  className={cn("rounded-lg border px-3 py-1.5 text-sm transition-colors", dias === v ? "border-primary/50 bg-primary/10 text-primary" : "border-border/60 hover:bg-primary/[0.05]")}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Origem</Label>
            <div className="flex gap-2">
              {(["admin", "compra"] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => setOrigem(o)}
                  className={cn("rounded-lg border px-3 py-1.5 text-sm transition-colors", origem === o ? "border-primary/50 bg-primary/10 text-primary" : "border-border/60 hover:bg-primary/[0.05]")}
                >
                  {o === "admin" ? "Dado pelo admin" : "Comprado"}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <Button onClick={dar} disabled={busy === "dar" || !userId[0]}>
            {busy === "dar" ? <Loader2 className="animate-spin" /> : <Crown />} Dar VIP
          </Button>
        </div>
      </GlassPanel>

      <GlassPanel title={`VIPs ativos (${data?.vips.length ?? 0})`} icon={Crown}>
        {loading || !data ? (
          <Skeleton className="h-40" />
        ) : !data.vips.length ? (
          <p className="text-sm text-muted-foreground">Ninguém é VIP ainda.</p>
        ) : (
          <ul className="divide-y divide-border/40">
            {data.vips.map((v) => (
              <li key={v.userId} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <Pessoa u={users[v.userId]} id={v.userId} />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {v.origem === "compra" ? "Comprado" : "Dado pelo admin"}
                    {v.concedidoPor && <> por {users[v.concedidoPor]?.nome ?? v.concedidoPor}</>} · desde {fmtDate(v.desde)}
                    {v.motivo && <> · {v.motivo}</>}
                  </p>
                </div>
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", v.expiraEm ? "bg-amber-400/10 text-amber-400" : "bg-success/10 text-success")}>
                  {v.expiraEm ? `expira ${fmtDate(v.expiraEm)}` : "permanente"}
                </span>
                <Button variant="ghost" size="icon-sm" aria-label="Remover VIP" disabled={busy === v.userId} onClick={() => remover(v.userId)} className="hover:text-destructive">
                  {busy === v.userId ? <Loader2 className="animate-spin" /> : <Trash2 />}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>

      <GlassPanel title="Histórico" description="Últimos 100 eventos." icon={History}>
        {!data?.logs.length ? (
          <p className="text-sm text-muted-foreground">Sem eventos.</p>
        ) : (
          <ul className="divide-y divide-border/40 text-sm">
            {data.logs.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <Pessoa u={users[l.userId]} id={l.userId} />
                <span className={cn("font-medium", l.acao === "remover" || l.acao === "expirou" ? "text-destructive" : "text-success")}>{ACAO[l.acao] ?? l.acao}</span>
                <span className="text-muted-foreground">
                  {l.acao === "conceder" || l.acao === "renovar" ? (l.dias ? `${l.dias} dias` : "permanente") : ""}
                  {l.origem === "compra" ? " · compra" : l.origem === "sistema" ? "" : " · admin"}
                  {l.por && <> · por {users[l.por]?.nome ?? l.por}</>}
                  {l.motivo && <> · {l.motivo}</>}
                </span>
                <span className="ml-auto text-xs text-muted-foreground" title={fmtDate(l.em, true)}>
                  {timeAgo(l.em)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>
    </div>
  );
}
