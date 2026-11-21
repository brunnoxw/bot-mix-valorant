"use client";

import { Crown } from "lucide-react";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ValMatch } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EloDelta } from "./shared";

const TEAM = { Red: { nome: "Time Vermelho", cor: "#FF4655" }, Blue: { nome: "Time Azul", cor: "#3EA6FF" } } as Record<string, { nome: string; cor: string }>;
export const teamInfo = (id: string) => TEAM[id] ?? { nome: id, cor: "#9CA3AF" };

export function MatchTeams({ match, base, compact }: { match: ValMatch; base?: string; compact?: boolean }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {match.times.map((t) => {
        const info = teamInfo(t.id);
        const jogadores = match.jogadores.filter((j) => j.time === t.id);
        return (
          <div key={t.id} className="overflow-hidden rounded-xl border">
            <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5" style={{ background: `${info.cor}14` }}>
              <span className="flex items-center gap-2 text-sm font-semibold">
                <span className="size-2 rounded-full" style={{ background: info.cor }} />
                {info.nome}
                {t.venceu && <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] text-success">Vitória</span>}
              </span>
              <span className="text-lg font-bold tabular-nums">{t.rounds}</span>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead className="pl-4">Jogador</TableHead>
                  <TableHead className="text-right">ACS</TableHead>
                  <TableHead className="text-right">K / D / A</TableHead>
                  {!compact && <TableHead className="hidden text-right sm:table-cell">HS%</TableHead>}
                  <TableHead className="pr-4 text-right">ELO</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jogadores.map((j) => {
                  const shots = j.headshots + j.bodyshots + j.legshots;
                  const nome = (
                    <span className="flex min-w-0 items-center gap-2">
                      {j.agente.icone && <img src={j.agente.icone} alt={j.agente.nome} title={j.agente.nome} className="size-7 rounded-md bg-muted" />}
                      <span className="min-w-0">
                        <span className={cn("block truncate text-sm", j.userId && "font-medium")}>
                          {j.nome}
                          <span className="text-muted-foreground">#{j.tag}</span>
                        </span>
                        {!j.userId && <span className="block text-[11px] text-muted-foreground/70">não vinculado</span>}
                      </span>
                      {j.mvp && <Crown className="size-3.5 shrink-0 text-yellow-400" aria-label="MVP" />}
                    </span>
                  );
                  return (
                    <TableRow key={j.puuid}>
                      <TableCell className="max-w-0 pl-4" style={{ width: "50%" }}>
                        {j.userId && base ? (
                          <Link href={`${base}/jogadores/${j.userId}`} className="hover:text-primary">
                            {nome}
                          </Link>
                        ) : (
                          nome
                        )}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{j.acs}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {j.kills} / {j.deaths} / {j.assists}
                      </TableCell>
                      {!compact && (
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">{shots ? Math.round((j.headshots / shots) * 100) : 0}%</TableCell>
                      )}
                      <TableCell className="pr-4 text-right">{j.userId ? <EloDelta value={j.eloDelta} /> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        );
      })}
    </div>
  );
}
