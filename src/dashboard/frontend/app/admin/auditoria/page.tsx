"use client";

import { History } from "lucide-react";
import { useState } from "react";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useApi } from "@/hooks/use-api";
import { auditLabel, timeAgo } from "@/lib/audit";
import type { AuditEntry } from "@/lib/types";

const FILTROS = [
  ["tudo", "Tudo"],
  ["guild", "Servidores"],
  ["valorant", "Valorant"],
  ["access_group", "Acessos"],
  ["settings", "Configurações"],
  ["emoji", "Emojis"],
  ["auth", "Logins"],
] as const;

export default function AuditoriaPage() {
  const [acao, setAcao] = useState("tudo");
  const { data, loading } = useApi<{ logs: AuditEntry[] }>(`/api/admin/auditoria?limit=150${acao !== "tudo" ? `&acao=${acao}` : ""}`);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin · Sistema" icon={History} title="Auditoria" description="Tudo que foi feito pelo painel (guardado por 90 dias)." />
      <div className="-mx-1 overflow-x-auto px-1">
        <ToggleGroup type="single" value={acao} onValueChange={(v) => v && setAcao(v)} variant="outline" size="sm" className="w-max">
          {FILTROS.map(([v, l]) => (
            <ToggleGroupItem key={v} value={v} className="px-3">
              {l}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <Card className="py-0">
        {loading && !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: skeleton
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : !data?.logs.length ? (
          <div className="p-6">
            <EmptyState icon={History} title="Nada registrado" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Quem</TableHead>
                <TableHead>Ação</TableHead>
                <TableHead className="hidden md:table-cell">Alvo</TableHead>
                <TableHead className="pr-4 text-right">Quando</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.logs.map((l) => (
                <TableRow key={l._id}>
                  <TableCell className="pl-4 font-medium">{l.username ?? l.userId}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{auditLabel(l.action)}</Badge>
                  </TableCell>
                  <TableCell className="hidden max-w-72 truncate text-muted-foreground md:table-cell">{l.target ?? "—"}</TableCell>
                  <TableCell className="pr-4 text-right text-xs text-muted-foreground" title={new Date(l.createdAt).toLocaleString("pt-BR")}>
                    {timeAgo(l.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
