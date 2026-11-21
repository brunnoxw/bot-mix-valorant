"use client";

import { Link2, Link2Off, Loader2, MoreHorizontal, Pencil, RefreshCw, RotateCcw, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserPicker } from "@/components/dashboard/pickers";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage } from "@/lib/api";
import type { ValPlayer } from "@/lib/types";
import { useValorant } from "./shared";

export function LinkPlayerDialog({ onLinked, defaultUserId }: { onLinked: (p: ValPlayer) => void; defaultUserId?: string }) {
  const { api: base } = useValorant();
  const [open, setOpen] = useState(false);
  const [userId, setUserId] = useState(defaultUserId ?? "");
  const [riotId, setRiotId] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = /^\d{17,20}$/.test(userId) && /^.{3,16}#[^\s#]{3,5}$/u.test(riotId.trim());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { player } = await api<{ player: ValPlayer }>(`${base}/players/link`, { method: "POST", body: { userId, riotId: riotId.trim() } });
      toast.success(`${player.riot?.nome}#${player.riot?.tag} vinculado a ${player.username}.`);
      onLinked(player);
      setOpen(false);
      setRiotId("");
      if (!defaultUserId) setUserId("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={defaultUserId ? "outline" : "default"}>
          {defaultUserId ? <Link2 /> : <UserPlus />} {defaultUserId ? "Vincular conta" : "Vincular jogador"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Vincular conta Riot</DialogTitle>
            <DialogDescription>Os jogadores também podem fazer isso sozinhos com /valorant vincular.</DialogDescription>
          </DialogHeader>
          {!defaultUserId && (
            <div className="grid gap-2">
              <Label htmlFor="link-user">Membro do servidor</Label>
              <UserPicker
                id="link-user"
                selected={userId ? [userId] : []}
                onChange={(ids) => setUserId(ids[0] ?? "")}
                searchUrl={`${base}/membros`}
                placeholder="Buscar membro"
                emptyHint="Digite o nome ou cole o ID do Discord."
              />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="link-riot">Riot ID</Label>
            <Input id="link-riot" value={riotId} onChange={(e) => setRiotId(e.target.value)} placeholder="Nome#TAG" maxLength={22} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!valid || busy}>
              {busy && <Loader2 className="animate-spin" />} Vincular
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PlayerActions({ p, onChange, onRemoveLink }: { p: ValPlayer; onChange: (p: ValPlayer) => void; onRemoveLink?: () => void }) {
  const { api: base } = useValorant();
  const [edit, setEdit] = useState(false);
  const [confirm, setConfirm] = useState<"reset" | "unlink" | null>(null);
  const [form, setForm] = useState({ elo: p.elo, vitorias: p.vitorias, derrotas: p.derrotas });
  const [busy, setBusy] = useState(false);
  const url = `${base}/players/${p.userId}`;

  async function run<T>(fn: () => Promise<T>, ok: string) {
    setBusy(true);
    try {
      const r = await fn();
      toast.success(ok);
      return r;
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8" aria-label="Ações" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel className="truncate text-xs text-muted-foreground">{p.username ?? p.userId}</DropdownMenuLabel>
          <DropdownMenuItem
            disabled={!p.riot}
            onClick={async () => {
              const r = await run(() => api<{ player: ValPlayer }>(`${url}/sync`, { method: "POST" }), "Rank atualizado pela HenrikDev.");
              if (r) onChange(r.player);
            }}
          >
            <RefreshCw /> Sincronizar rank
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              setForm({ elo: p.elo, vitorias: p.vitorias, derrotas: p.derrotas });
              setEdit(true);
            }}
          >
            <Pencil /> Editar ELO e placar
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setConfirm("reset")}>
            <RotateCcw /> Resetar estatísticas
          </DropdownMenuItem>
          {p.riot && (
            <DropdownMenuItem variant="destructive" onClick={() => setConfirm("unlink")}>
              <Link2Off /> Desvincular conta Riot
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={edit} onOpenChange={setEdit}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Editar {p.username}</DialogTitle>
            <DialogDescription>Correção manual. Fica registrada na auditoria.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3">
            {(["elo", "vitorias", "derrotas"] as const).map((k) => (
              <div key={k} className="grid gap-1.5">
                <Label htmlFor={`edit-${k}`} className="capitalize">
                  {k === "elo" ? "ELO" : k}
                </Label>
                <Input id={`edit-${k}`} type="number" min={0} value={form[k]} onChange={(e) => setForm({ ...form, [k]: Math.max(0, Number(e.target.value)) })} />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              disabled={busy}
              onClick={async () => {
                const r = await run(() => api<{ player: ValPlayer }>(url, { method: "PATCH", body: form }), "Jogador atualizado.");
                if (r) {
                  onChange(r.player);
                  setEdit(false);
                }
              }}
            >
              {busy && <Loader2 className="animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirm} onOpenChange={(v) => !v && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "reset" ? `Resetar ${p.username}?` : `Desvincular ${p.riot?.nome}#${p.riot?.tag}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "reset"
                ? "ELO volta ao inicial e as estatísticas da temporada zeram. As partidas continuam no histórico."
                : "A conta Riot sai deste jogador. Estatísticas e ELO continuam. Partidas futuras com essa conta não contam até vincular de novo."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={async () => {
                if (confirm === "reset") {
                  const r = await run(() => api<{ player: ValPlayer }>(`${url}/reset`, { method: "POST" }), "Estatísticas resetadas.");
                  if (r) onChange(r.player);
                } else {
                  const r = await run(() => api(`${url}/link`, { method: "DELETE" }), "Conta desvinculada.");
                  if (r) {
                    onChange({ ...p, riot: null });
                    onRemoveLink?.();
                  }
                }
                setConfirm(null);
              }}
            >
              {confirm === "reset" ? "Resetar" : "Desvincular"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
