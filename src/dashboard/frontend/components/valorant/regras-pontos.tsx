"use client";

import { Award, Flame, Gauge, Trophy } from "lucide-react";
import { Field, SwitchRow } from "@/components/dashboard/form-fields";
import { FormSection } from "@/components/dashboard/save-bar";
import { Input } from "@/components/ui/input";
import type { ValElo, ValRankingRegras } from "@/lib/types";

function Num({
  id,
  value,
  onChange,
  min,
  max,
  step = 1,
  disabled,
}: {
  id: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
}) {
  return (
    <Input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => {
        const n = Number(e.target.value);
        if (!Number.isNaN(n)) onChange(n);
      }}
      onBlur={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))}
    />
  );
}

function Simulacao({ elo }: { elo: ValElo }) {
  const k = elo.k;
  const ganhaMin = elo.pesoAcs ? Math.round(k * elo.acsMin) : k;
  const ganhaMax = elo.pesoAcs ? Math.round(k * elo.acsMax) : k;
  const perdeMin = elo.pesoAcs ? Math.round(k / elo.acsMax) : k;
  const perdeMax = elo.pesoAcs ? Math.round(k / elo.acsMin) : k;
  return (
    <div className="rounded-xl border border-primary/15 bg-primary/[0.05] p-4 text-sm sm:col-span-2">
      <p className="mb-2 text-[10px] font-bold tracking-[0.18em] text-primary/70 uppercase">Simulação · times do mesmo nível</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <p>
          Vitória:{" "}
          <span className="font-semibold text-success">
            +{ganhaMin}
            {ganhaMax !== ganhaMin && ` a +${ganhaMax}`}
          </span>
          {elo.bonusMvp > 0 && <span className="text-muted-foreground"> · MVP +{elo.bonusMvp}</span>}
          {elo.bonusSequencia > 0 && (
            <span className="text-muted-foreground">
              {" "}
              · {elo.sequenciaMinima}ª seguida em diante +{elo.bonusSequencia}
            </span>
          )}
        </p>
        <p>
          Derrota:{" "}
          <span className="font-semibold text-destructive">
            −{perdeMin}
            {perdeMax !== perdeMin && ` a −${perdeMax}`}
          </span>
        </p>
      </div>
      <p className="mt-2 text-xs text-muted-foreground/70">
        Valores aproximados. Contra time mais forte se ganha mais; contra mais fraco, menos.
        {elo.pesoPlacar && " Placar elástico (13–2) vale até 20% a mais e apertado (13–11) até 20% a menos."}
      </p>
    </div>
  );
}

export function RegrasPontos({
  elo,
  ranking,
  onElo,
  onRanking,
  disabled,
  prefix = "r",
}: {
  elo: ValElo;
  ranking: ValRankingRegras;
  onElo: (patch: Partial<ValElo>) => void;
  onRanking: (patch: Partial<ValRankingRegras>) => void;
  disabled?: boolean;
  prefix?: string;
}) {
  const id = (s: string) => `${prefix}-${s}`;
  return (
    <>
      <FormSection icon={Gauge} title="Sistema de ELO" description="Elo clássico entre os times; dentro do time os pontos podem ser divididos pelo ACS.">
        <Field label="ELO inicial" htmlFor={id("ini")} hint="Pontos de quem joga pela primeira vez.">
          <Num id={id("ini")} value={elo.inicial} min={0} max={10000} onChange={(v) => onElo({ inicial: v })} disabled={disabled} />
        </Field>
        <Field label="Pontos base por partida (K)" htmlFor={id("k")} hint="Times do mesmo nível: ±K. Maior = ranking mexe mais rápido.">
          <Num id={id("k")} value={elo.k} min={1} max={200} onChange={(v) => onElo({ k: v })} disabled={disabled} />
        </Field>
        <Field label="Mínimo de vinculados" htmlFor={id("minv")} hint="Jogadores com conta Riot na partida para ela contar.">
          <Num id={id("minv")} value={elo.minimoVinculados} min={1} max={10} onChange={(v) => onElo({ minimoVinculados: v })} disabled={disabled} />
        </Field>
        <SwitchRow
          id={id("placar")}
          label="Placar influencia os pontos"
          hint="13–2 vale mais que 13–11 (de 0,8× a 1,2× a base)."
          checked={elo.pesoPlacar}
          onChange={(v) => onElo({ pesoPlacar: v })}
          disabled={disabled}
        />
        <SwitchRow
          id={id("acs")}
          label="Peso por desempenho (ACS)"
          hint="Quem carregou ganha mais; quem foi pior perde mais. Desligado: todos iguais."
          checked={elo.pesoAcs}
          onChange={(v) => onElo({ pesoAcs: v })}
          disabled={disabled}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Peso mínimo" htmlFor={id("amin")} hint="0,1 a 1">
            <Num id={id("amin")} value={elo.acsMin} min={0.1} max={1} step={0.05} onChange={(v) => onElo({ acsMin: v })} disabled={disabled || !elo.pesoAcs} />
          </Field>
          <Field label="Peso máximo" htmlFor={id("amax")} hint="1 a 3">
            <Num id={id("amax")} value={elo.acsMax} min={1} max={3} step={0.05} onChange={(v) => onElo({ acsMax: v })} disabled={disabled || !elo.pesoAcs} />
          </Field>
        </div>
        <Simulacao elo={elo} />
      </FormSection>

      <FormSection icon={Award} title="Bônus" description="Pontos extras somados por cima do Elo (0 = desligado).">
        <Field label="Bônus de MVP" htmlFor={id("mvp")} hint="Para quem teve o maior ACS da partida.">
          <Num id={id("mvp")} value={elo.bonusMvp} min={0} max={50} onChange={(v) => onElo({ bonusMvp: v })} disabled={disabled} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Bônus de sequência" htmlFor={id("seq")} hint="Por vitória seguida.">
            <Num id={id("seq")} value={elo.bonusSequencia} min={0} max={50} onChange={(v) => onElo({ bonusSequencia: v })} disabled={disabled} />
          </Field>
          <Field label="A partir de" htmlFor={id("seqmin")} hint="vitórias seguidas">
            <Num
              id={id("seqmin")}
              value={elo.sequenciaMinima}
              min={2}
              max={10}
              onChange={(v) => onElo({ sequenciaMinima: v })}
              disabled={disabled || !elo.bonusSequencia}
            />
          </Field>
        </div>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground/70 sm:col-span-2">
          <Flame className="mt-0.5 size-3.5 shrink-0 text-amber-400" />
          Bônus não saem do time perdedor: com eles ligados, o total de pontos do servidor cresce um pouco a cada partida.
        </p>
      </FormSection>

      <FormSection icon={Trophy} title="Ranking">
        <Field label="Mínimo de partidas" htmlFor={id("minp")} hint="Para aparecer nos rankings de K/D, ACS, winrate e HS%.">
          <Num id={id("minp")} value={ranking.minimoPartidas} min={0} max={100} onChange={(v) => onRanking({ minimoPartidas: v })} disabled={disabled} />
        </Field>
      </FormSection>
    </>
  );
}
