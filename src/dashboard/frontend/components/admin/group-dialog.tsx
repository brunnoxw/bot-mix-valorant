"use client";

import { Globe, Loader2, Server } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { UserChip, UserPicker } from "@/components/dashboard/pickers";
import { moduleIcon } from "@/components/shell/nav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api";
import { displayName, initials } from "@/lib/discord";
import type { AccessGroup, DiscordUserLite, GuildStatus, ModuleManifest } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GuildStatusBadge } from "./guild-status";

export type Catalogo = { modulos: ModuleManifest[]; servidores: { id: string; name: string; icon: string | null; status: GuildStatus }[] };
type Draft = Omit<AccessGroup, "id" | "createdAt" | "updatedAt">;
const EMPTY: Draft = { name: "", description: "", color: "#22C55E", permissions: [], members: [], guildIds: [] };

function expand(perms: string[], modulos: ModuleManifest[]) {
  const set = new Set<string>();
  for (const p of perms) {
    const [mod, perm] = p.split(":");
    const m = modulos.find((x) => x.slug === mod);
    if (!m) continue;
    if (perm === "*") for (const x of m.permissoes) set.add(`${mod}:${x.slug}`);
    else set.add(p);
  }
  return set;
}

export function GroupDialog({
  open,
  onOpenChange,
  group,
  catalogo,
  users,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  group: AccessGroup | null;
  catalogo: Catalogo;
  users: Record<string, DiscordUserLite>;
  onSaved: (g: AccessGroup, users: Record<string, DiscordUserLite>) => void;
}) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [perms, setPerms] = useState<Set<string>>(new Set());
  const [todos, setTodos] = useState(true);
  const [known, setKnown] = useState<Record<string, DiscordUserLite>>({});
  const [busy, setBusy] = useState<"save" | null>(null);

  useEffect(() => {
    if (!open) return;
    const base = group ? { ...group } : EMPTY;
    setDraft(base);
    setPerms(expand(base.permissions, catalogo.modulos));
    setTodos(!base.guildIds.length);
    setKnown(users);
  }, [open, group, catalogo.modulos, users]);

  const knownOptions = useMemo(
    () => Object.values(known).map((u) => ({ id: u.id, nome: displayName(u), username: u.username, avatar: u.avatar })),
    [known]
  );

  const toggle = (mod: string, perm: string, on: boolean) =>
    setPerms((s) => {
      const n = new Set(s);
      if (on) {
        n.add(`${mod}:${perm}`);
        n.add(`${mod}:view`);
      } else {
        n.delete(`${mod}:${perm}`);
        if (perm === "view") for (const k of [...n]) if (k.startsWith(`${mod}:`)) n.delete(k);
      }
      return n;
    });

  async function save() {
    setBusy("save");
    const body = { ...draft, permissions: [...perms], guildIds: todos ? [] : draft.guildIds };
    try {
      const res = group
        ? await api<{ group: AccessGroup }>(`/api/admin/acessos/${group.id}`, { method: "PATCH", body })
        : await api<{ group: AccessGroup }>("/api/admin/acessos", { method: "POST", body });
      toast.success(group ? "Grupo atualizado." : "Grupo criado.");
      onSaved(res.group, known);
      onOpenChange(false);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border/40 p-5">
          <DialogTitle>{group ? `Editar "${group.name}"` : "Novo grupo de acesso"}</DialogTitle>
          <DialogDescription>Quem entra no painel dos servidores e o que pode fazer em cada sistema.</DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[calc(92dvh-160px)]">
          <div className="grid gap-6 p-5">
            <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
              <div className="grid gap-2">
                <Label htmlFor="g-name">Nome</Label>
                <Input id="g-name" value={draft.name} maxLength={40} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="ex.: Staff do mix" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="g-color">Cor</Label>
                <input id="g-color" type="color" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value.toUpperCase() })} className="h-10 w-16 cursor-pointer rounded-xl border border-border/60 bg-background/40 p-1" />
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="g-desc">Descrição</Label>
                <Textarea id="g-desc" rows={2} maxLength={200} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </div>
            </div>

            <div className="grid gap-3">
              <Label>Em quais servidores</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { v: true, icon: Globe, t: "Todos os servidores", d: "Inclusive os que você autorizar depois." },
                  { v: false, icon: Server, t: "Servidores escolhidos", d: "Só nos marcados abaixo." },
                ].map((o) => (
                  <button
                    key={o.t}
                    type="button"
                    onClick={() => setTodos(o.v)}
                    className={cn("flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all", todos === o.v ? "border-primary/40 bg-primary/[0.07] shadow-[0_0_18px] shadow-primary/10" : "border-border/50 bg-card/40 hover:border-primary/25 hover:bg-primary/[0.04]")}
                  >
                    <o.icon className={cn("mt-0.5 size-4", todos === o.v ? "text-primary" : "text-muted-foreground")} />
                    <span>
                      <span className="block text-sm font-medium">{o.t}</span>
                      <span className="block text-xs text-muted-foreground">{o.d}</span>
                    </span>
                  </button>
                ))}
              </div>
              {!todos && (
                <div className="scrollbar-thin grid max-h-48 gap-1 overflow-y-auto rounded-xl border border-border/50 bg-background/30 p-2">
                  {catalogo.servidores.map((s) => (
                    <label key={s.id} htmlFor={`sv-${s.id}`} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-primary/[0.05]">
                      <Checkbox
                        id={`sv-${s.id}`}
                        checked={draft.guildIds.includes(s.id)}
                        onCheckedChange={(v) => setDraft((d) => ({ ...d, guildIds: v ? [...d.guildIds, s.id] : d.guildIds.filter((x) => x !== s.id) }))}
                      />
                      <Avatar className="size-6 rounded-md">
                        <AvatarImage src={s.icon ?? undefined} alt="" />
                        <AvatarFallback className="rounded-md text-[10px]">{initials(s.name)}</AvatarFallback>
                      </Avatar>
                      <span className="flex-1 truncate text-sm">{s.name}</span>
                      <GuildStatusBadge status={s.status} />
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-3">
              <Label>Permissões</Label>
              {catalogo.modulos.map((m) => {
                const Icon = moduleIcon(m.icone);
                const all = m.permissoes.every((p) => perms.has(`${m.slug}:${p.slug}`));
                return (
                  <div key={m.slug} className="overflow-hidden rounded-xl border border-border/50 bg-card/30">
                    <div className="flex items-center justify-between gap-2 border-b border-border/40 px-3 py-2.5" style={{ background: `${m.cor}12` }}>
                      <span className="flex items-center gap-2 text-sm font-medium">
                        <Icon className="size-4" style={{ color: m.cor }} /> {m.nome}
                      </span>
                      <button
                        type="button"
                        className="text-xs text-primary hover:underline"
                        onClick={() =>
                          setPerms((s) => {
                            const n = new Set(s);
                            for (const p of m.permissoes) all ? n.delete(`${m.slug}:${p.slug}`) : n.add(`${m.slug}:${p.slug}`);
                            return n;
                          })
                        }
                      >
                        {all ? "Remover todas" : "Marcar todas"}
                      </button>
                    </div>
                    <div className="divide-y divide-border/40">
                      {m.permissoes.map((p) => (
                        <label key={p.slug} htmlFor={`p-${m.slug}-${p.slug}`} className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-primary/[0.03]">
                          <Checkbox id={`p-${m.slug}-${p.slug}`} className="mt-0.5" checked={perms.has(`${m.slug}:${p.slug}`)} onCheckedChange={(v) => toggle(m.slug, p.slug, !!v)} />
                          <span>
                            <span className="block text-sm">{p.label}</span>
                            <span className="block text-xs text-muted-foreground">{p.descricao}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-3">
              <Label htmlFor="g-member">Membros ({draft.members.length})</Label>
              <UserPicker
                id="g-member"
                multiple
                selected={draft.members}
                known={knownOptions}
                searchUrl="/api/admin/usuarios"
                placeholder="Adicionar pessoas"
                emptyHint="Digite 2+ letras do nome ou cole o ID do Discord."
                onChange={(ids, us) => {
                  setKnown((k) => {
                    const n = { ...k };
                    for (const u of us) n[u.id] = { id: u.id, username: u.username ?? null, globalName: u.nome, avatar: u.avatar };
                    return n;
                  });
                  setDraft((d) => ({ ...d, members: ids }));
                }}
              />
              {draft.members.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {draft.members.map((id) => {
                    const u = known[id];
                    return (
                      <li key={id}>
                        <UserChip
                          user={{ id, nome: u ? displayName(u) : id, avatar: u?.avatar ?? null }}
                          onRemove={() => setDraft((d) => ({ ...d, members: d.members.filter((x) => x !== id) }))}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </ScrollArea>

        <DialogFooter className="border-t border-border/40 p-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy === "save"}>
            Cancelar
          </Button>
          <Button onClick={save} disabled={busy === "save" || draft.name.trim().length < 2 || (!todos && !draft.guildIds.length)}>
            {busy === "save" && <Loader2 className="animate-spin" />} {group ? "Salvar" : "Criar grupo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
