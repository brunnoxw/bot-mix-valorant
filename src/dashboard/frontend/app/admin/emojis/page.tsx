"use client";

import { Copy, RefreshCw, Search, Smile, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmojiUploadDialog } from "@/components/dashboard/emoji-upload-dialog";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import type { AppEmoji, EmojiStats } from "@/lib/types";

type Res = { emojis: AppEmoji[]; stats: EmojiStats };

export default function EmojisPage() {
  const { data, setData, loading, error } = useApi<Res>("/api/admin/emojis");
  const [q, setQ] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [toDelete, setToDelete] = useState<AppEmoji | null>(null);
  const emojis = useMemo(() => (data?.emojis ?? []).filter((e) => e.name.toLowerCase().includes(q.toLowerCase())), [data, q]);

  async function refresh() {
    setRefreshing(true);
    try {
      setData(await api<Res>("/api/admin/emojis/refresh", { method: "POST" }));
      toast.success("Cache de emojis recarregado.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRefreshing(false);
    }
  }

  async function remove() {
    if (!toDelete) return;
    try {
      await api(`/api/admin/emojis/${toDelete.id}`, { method: "DELETE" });
      setData((d) => (d ? { ...d, emojis: d.emojis.filter((e) => e.id !== toDelete.id) } : d));
      toast.success(`Emoji :${toDelete.name}: removido.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setToDelete(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin · Bot" icon={Smile}
        title="Emojis"
        description="Emojis da aplicação usados pelo bot. O cache é compartilhado com o bot em tempo real (getEmoji)."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={refresh} disabled={refreshing}>
              <RefreshCw className={refreshing ? "animate-spin" : ""} /> Recarregar cache
            </Button>
            <EmojiUploadDialog onCreated={(e) => setData((d) => (d ? { ...d, emojis: [...d.emojis, e].sort((a, b) => a.name.localeCompare(b.name)) } : d))} />
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pelo nome" className="pl-8" />
        </div>
        {data && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Badge variant={data.stats.ready ? "default" : "secondary"}>{data.stats.ready ? "Cache pronto" : "Cache montando"}</Badge>
            {data.emojis.length} emojis
          </div>
        )}
      </div>

      {error ? (
        <EmptyState icon={Smile} title="Não foi possível carregar" description={error.message} />
      ) : loading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : !emojis.length ? (
        <EmptyState icon={Smile} title={q ? "Nenhum emoji encontrado" : "Nenhum emoji ainda"} description={q ? undefined : "Adicione pelo botão acima ou coloque arquivos em src/assets/emojis."} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {emojis.map((e) => (
            <div key={e.id} className="group relative flex flex-col items-center gap-2 rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm p-4 transition-colors hover:border-primary/40">
              <img src={e.url} alt={e.name} loading="lazy" className="size-12 object-contain" />
              <p className="w-full truncate text-center font-mono text-xs" title={e.name}>
                {e.name}
              </p>
              <div className="flex gap-1 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => navigator.clipboard.writeText(e.formato).then(() => toast.success("Formato copiado!"))}>
                      <Copy className="size-3.5" />
                      <span className="sr-only">Copiar formato</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Copiar {e.formato}</TooltipContent>
                </Tooltip>
                <Button variant="ghost" size="icon" className="size-7 text-destructive hover:text-destructive" onClick={() => setToDelete(e)}>
                  <Trash2 className="size-3.5" />
                  <span className="sr-only">Remover</span>
                </Button>
              </div>
              {e.animated && (
                <Badge variant="secondary" className="absolute top-2 right-2 px-1.5 text-[10px]">
                  GIF
                </Badge>
              )}
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover :{toDelete?.name}:?</AlertDialogTitle>
            <AlertDialogDescription>O emoji é apagado da aplicação no Discord e de src/assets/emojis. Não dá para desfazer.</AlertDialogDescription>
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
