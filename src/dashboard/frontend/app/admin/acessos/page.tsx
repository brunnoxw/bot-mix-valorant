"use client";

import { Globe, Pencil, Plus, Server, ShieldCheck, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { type Catalogo, GroupDialog } from "@/components/admin/group-dialog";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import { displayName, initials } from "@/lib/discord";
import type { AccessGroup, DiscordUserLite } from "@/lib/types";

type ListRes = { groups: AccessGroup[]; users: Record<string, DiscordUserLite> };

export default function AcessosPage() {
  const list = useApi<ListRes>("/api/admin/acessos");
  const catalogo = useApi<Catalogo>("/api/admin/acessos/catalogo");
  const [editing, setEditing] = useState<AccessGroup | null>(null);
  const [open, setOpen] = useState(false);
  const [toDelete, setToDelete] = useState<AccessGroup | null>(null);

  const labelOf = (perm: string) => {
    const [mod, p] = perm.split(":");
    const m = catalogo.data?.modulos.find((x) => x.slug === mod);
    if (!m) return perm;
    return p === "*" ? `${m.nome}: tudo` : `${m.nome}: ${m.permissoes.find((x) => x.slug === p)?.label ?? p}`;
  };
  const guildName = (id: string) => catalogo.data?.servidores.find((g) => g.id === id)?.name ?? id;
  const groups = list.data?.groups ?? [];

  async function remove() {
    if (!toDelete) return;
    try {
      await api(`/api/admin/acessos/${toDelete.id}`, { method: "DELETE" });
      list.setData((d) => (d ? { ...d, groups: d.groups.filter((g) => g.id !== toDelete.id) } : d));
      toast.success("Grupo removido. Os membros perdem o acesso em até 30s.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setToDelete(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin · Bot" icon={ShieldCheck}
        title="Acessos"
        description="Ninguém entra no painel sozinho: libere pessoas criando grupos com permissões por sistema e por servidor. Donos (OWNER_IDS) têm acesso total."
        actions={
          <Button
            size="sm"
            disabled={!catalogo.data}
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus /> Novo grupo
          </Button>
        }
      />

      {list.loading || catalogo.loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : !groups.length ? (
        <EmptyState icon={ShieldCheck} title="Nenhum grupo ainda" description="Crie um grupo (ex.: Staff do mix) e adicione os IDs do Discord das pessoas." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {groups.map((g) => (
            <Card key={g.id} className="gap-0 py-0">
              <CardContent className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-medium">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: g.color }} />
                      <span className="truncate">{g.name}</span>
                    </p>
                    {g.description && <p className="mt-1 text-sm text-muted-foreground">{g.description}</p>}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="Editar"
                      onClick={() => {
                        setEditing(g);
                        setOpen(true);
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" aria-label="Remover" onClick={() => setToDelete(g)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {g.guildIds.length ? (
                    g.guildIds.map((id) => (
                      <Badge key={id} variant="outline" className="gap-1">
                        <Server className="size-3" /> {guildName(id)}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="outline" className="gap-1">
                      <Globe className="size-3" /> Todos os servidores
                    </Badge>
                  )}
                  {g.permissions.length ? (
                    g.permissions.map((p) => (
                      <Badge key={p} variant="secondary">
                        {labelOf(p)}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="destructive">Sem permissões</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 border-t pt-3">
                  <Users className="size-4 text-muted-foreground" />
                  <div className="flex -space-x-2">
                    {g.members.slice(0, 8).map((id) => {
                      const u = list.data?.users[id];
                      const name = u ? displayName(u) : id;
                      return (
                        <Avatar key={id} className="size-7 ring-2 ring-card" title={name}>
                          <AvatarImage src={u?.avatar ?? undefined} alt={name} />
                          <AvatarFallback className="text-[10px]">{initials(name)}</AvatarFallback>
                        </Avatar>
                      );
                    })}
                  </div>
                  <span className="text-xs text-muted-foreground">{g.members.length ? `${g.members.length} membro(s)` : "Nenhum membro"}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {catalogo.data && (
        <GroupDialog
          open={open}
          onOpenChange={setOpen}
          group={editing}
          catalogo={catalogo.data}
          users={list.data?.users ?? {}}
          onSaved={(saved, users) =>
            list.setData((d) => {
              const base = d ?? { groups: [], users: {} };
              const exists = base.groups.some((x) => x.id === saved.id);
              return {
                users: { ...base.users, ...users },
                groups: (exists ? base.groups.map((x) => (x.id === saved.id ? saved : x)) : [...base.groups, saved]).sort((a, b) => a.name.localeCompare(b.name)),
              };
            })
          }
        />
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover o grupo &quot;{toDelete?.name}&quot;?</AlertDialogTitle>
            <AlertDialogDescription>Quem não estiver em outro grupo perde o acesso ao painel.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive text-white hover:bg-destructive/90">
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
