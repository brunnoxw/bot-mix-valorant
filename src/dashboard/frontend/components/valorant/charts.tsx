"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { ValOverview } from "@/lib/types";

const partidasCfg = { partidas: { label: "Partidas", color: "var(--chart-1)" } } satisfies ChartConfig;
const jogadoresCfg = { jogadores: { label: "Jogadores", color: "var(--chart-1)" } } satisfies ChartConfig;

const diaCurto = (d: string) => {
  const [, m, dd] = d.split("-");
  return `${dd}/${m}`;
};

export function ActivityChart({ data }: { data: ValOverview["atividade"] }) {
  return (
    <ChartContainer config={partidasCfg} className="aspect-auto h-52 w-full">
      <BarChart data={data} margin={{ left: -20, right: 4, top: 8 }}>
        <CartesianGrid vertical={false} strokeOpacity={0.35} />
        <XAxis dataKey="dia" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} tickFormatter={diaCurto} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.4 }}
          content={<ChartTooltipContent labelFormatter={(v) => new Date(`${v}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" })} />}
        />
        <Bar dataKey="partidas" fill="var(--color-partidas)" radius={[4, 4, 0, 0]} maxBarSize={18} />
      </BarChart>
    </ChartContainer>
  );
}

export function RanksChart({ data }: { data: ValOverview["ranks"] }) {
  return (
    <ChartContainer config={jogadoresCfg} className="aspect-auto h-56 w-full">
      <BarChart data={data} margin={{ left: -20, right: 4, top: 8, bottom: 4 }}>
        <CartesianGrid vertical={false} strokeOpacity={0.35} />
        <XAxis
          dataKey="nome"
          tickLine={false}
          axisLine={false}
          interval={0}
          height={44}
          tick={({ x, y, payload, index }) => (
            <g transform={`translate(${x},${y})`}>
              <image href={data[index]?.icone} x={-12} y={2} width={24} height={24} />
              <title>{payload.value}</title>
            </g>
          )}
        />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
        <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.4 }} content={<ChartTooltipContent />} />
        <Bar dataKey="jogadores" fill="var(--color-jogadores)" radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ChartContainer>
  );
}

export function MapsBars({ data }: { data: ValOverview["mapas"] }) {
  const max = Math.max(1, ...data.map((m) => m.partidas));
  return (
    <ul className="space-y-2.5">
      {data.map((m) => (
        <li key={m.nome} className="flex items-center gap-3">
          <div className="relative h-9 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
            {m.icone && <img src={m.icone} alt="" className="size-full object-cover" loading="lazy" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium">{m.nome}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {m.partidas} partida(s) · ~{m.roundsMedio} rounds
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-chart-1" style={{ width: `${(m.partidas / max) * 100}%` }} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
