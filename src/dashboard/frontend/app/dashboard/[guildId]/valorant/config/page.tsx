"use client";

import { Check, Eye, Globe, Map as MapIcon, Palette, Server, Settings2, Shield, SlidersHorizontal, Swords } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ChannelSelect, Field, RoleSelect, SwitchRow } from "@/components/dashboard/form-fields";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { FormSection, SaveBar } from "@/components/dashboard/save-bar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { RegrasPontos } from "@/components/valorant/regras-pontos";
import { useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { api as call, errorMessage } from "@/lib/api";
import type { ValConfig, ValConfigResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

type Form = Pick<ValConfig, "corEmbed" | "regiao" | "canais" | "cargos" | "mix" | "pontosPersonalizados" | "elo" | "ranking"> & { temporada: { nome: string }; rankingPublico: boolean };
const pick = (c: ValConfig): Form => ({
  corEmbed: c.corEmbed,
  regiao: c.regiao,
  canais: c.canais,
  cargos: c.cargos,
  mix: c.mix,
  pontosPersonalizados: c.pontosPersonalizados,
  elo: c.elo,
  ranking: c.ranking,
  temporada: { nome: c.temporada.nome },
  rankingPublico: !!c.rankingPublico,
});

const REGIOES: Record<string, string> = { br: "Brasil", latam: "LATAM", na: "América do Norte", eu: "Europa", ap: "Ásia-Pacífico", kr: "Coreia" };

function Opcoes<T extends string | number>({ id, value, onChange, options, disabled }: { id: string; value: T; onChange: (v: T) => void; options: [T, string][]; disabled?: boolean }) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange((typeof value === "number" ? Number(v) : v) as T)} disabled={disabled}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => (
          <SelectItem key={String(v)} value={String(v)}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function ValorantConfigPage() {
  const { api, can } = useValorant();
  const { data, setData, loading, error } = useApi<ValConfigResponse>(`${api}/config`);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(pick(data.config));
  }, [data]);
  const dirty = useMemo(() => !!data && !!form && JSON.stringify(pick(data.config)) !== JSON.stringify(form), [data, form]);

  if (error) return <EmptyState icon={Server} title={error.message} />;
  if (loading || !data || !form) return <Skeleton className="h-[600px] rounded-xl" />;

  const ro = !can("config");
  const { channels, roles, maps, padrao } = data.meta;
  const set = <K extends keyof Form>(k: K, v: Partial<Form[K]> | Form[K]) =>
    setForm((f) => (f ? { ...f, [k]: typeof v === "object" && v !== null ? { ...(f[k] as object), ...v } : v } : f));

  async function save() {
    if (!form) return;
    setSaving(true);
    try {
      const body = form.pontosPersonalizados ? form : { ...form, elo: undefined, ranking: undefined };
      const { config } = await call<{ config: ValConfig }>(`${api}/config`, { method: "PUT", body });
      setData((d) => (d ? { ...d, config } : d));
      toast.success("Configurações salvas. O bot já usa os novos valores.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pb-24">
      <PageHeader eyebrow="Valorant" icon={Settings2}
        title="Configurações"
        description="Canais, cargos, regras do mix e sistema de pontos deste servidor."
        actions={
          ro && (
            <Badge variant="secondary" className="gap-1">
              <Eye className="size-3" /> Somente leitura
            </Badge>
          )
        }
      />

      <FormSection icon={Palette} title="Geral" description="Aparência e região das contas Riot.">
        <Field label="Cor das embeds e cards" htmlFor="cor">
          <div className="flex gap-2">
            <input
              type="color"
              aria-label="Escolher cor"
              value={form.corEmbed}
              onChange={(e) => set("corEmbed", e.target.value.toUpperCase())}
              disabled={ro}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-xl border border-border/60 bg-background/40 p-1"
            />
            <Input id="cor" value={form.corEmbed} maxLength={7} onChange={(e) => set("corEmbed", e.target.value)} disabled={ro} className="font-mono" />
          </div>
        </Field>
        <Field label="Região (HenrikDev)" htmlFor="regiao" hint="Usada para buscar partidas e rank.">
          <Opcoes id="regiao" value={form.regiao} onChange={(v) => set("regiao", v)} options={data.meta.regioes.map((r) => [r, REGIOES[r] ?? r])} disabled={ro} />
        </Field>
        <Field label="Nome da temporada atual" htmlFor="temp">
          <Input id="temp" value={form.temporada.nome} maxLength={40} onChange={(e) => set("temporada", { nome: e.target.value })} disabled={ro} />
        </Field>
      </FormSection>

      <FormSection icon={Server} title="Canais" description="Onde o bot publica a fila, resultados e logs.">
        <Field label="Canal da fila" htmlFor="fila">
          <ChannelSelect id="fila" type="text" channels={channels} value={form.canais.fila} onChange={(v) => set("canais", { fila: v })} disabled={ro} />
        </Field>
        <Field label="Canal de resultados" htmlFor="res" hint="Card de cada partida importada.">
          <ChannelSelect id="res" type="text" channels={channels} value={form.canais.resultados} onChange={(v) => set("canais", { resultados: v })} disabled={ro} />
        </Field>
        <Field label="Canal das partidas" htmlFor="part" hint="Onde ficam os mixes em andamento. Vazio = cada mix abre um tópico próprio no canal da fila.">
          <ChannelSelect id="part" type="text" channels={channels} value={form.canais.partidas ?? null} onChange={(v) => set("canais", { partidas: v })} disabled={ro} />
        </Field>
        <Field label="Canal de logs" htmlFor="logs">
          <ChannelSelect id="logs" type="text" channels={channels} value={form.canais.logs} onChange={(v) => set("canais", { logs: v })} disabled={ro} />
        </Field>
        <Field label="Categoria das partidas" htmlFor="cat" hint="Canais de voz dos times.">
          <ChannelSelect id="cat" type="category" channels={channels} value={form.canais.categoriaPartidas} onChange={(v) => set("canais", { categoriaPartidas: v })} disabled={ro} />
        </Field>
        <Field label="Lobby de voz" htmlFor="lobby">
          <ChannelSelect id="lobby" type="voice" channels={channels} value={form.canais.lobbyVoz} onChange={(v) => set("canais", { lobbyVoz: v })} disabled={ro} />
        </Field>
      </FormSection>

      <FormSection icon={Shield} title="Cargos">
        <Field label="Cargo de jogador" htmlFor="jog" hint="Necessário para entrar na fila.">
          <RoleSelect id="jog" noneLabel="Qualquer membro" roles={roles} value={form.cargos.jogador} onChange={(v) => set("cargos", { jogador: v })} disabled={ro} />
        </Field>
        <Field label="Cargo de staff do mix" htmlFor="staff" hint="Balanceia, muda tamanho, limpa a fila, registra vitória e cancela.">
          <RoleSelect id="staff" roles={roles} value={form.cargos.staff} onChange={(v) => set("cargos", { staff: v })} disabled={ro} />
        </Field>
        <Field label="Cargo de aviso" htmlFor="ping">
          <RoleSelect id="ping" roles={roles} value={form.cargos.ping} onChange={(v) => set("cargos", { ping: v })} disabled={ro} />
        </Field>
      </FormSection>

      <FormSection icon={Swords} title="Regras do mix" description="Fila, montagem dos times, mapa e calls. A staff (cargo abaixo ou Gerenciar Servidor) pode balancear, limpar e cancelar.">
        <Field label="Formato" htmlFor="fmt">
          <Opcoes id="fmt" value={form.mix.jogadoresPorTime} onChange={(v) => set("mix", { jogadoresPorTime: v })} options={[5, 4, 3, 2].map((n) => [n, `${n}v${n} · ${n * 2} jogadores`])} disabled={ro} />
        </Field>
        <Field label="Montagem dos times" htmlFor="sel">
          <Opcoes
            id="sel"
            value={form.mix.modoSelecao}
            onChange={(v) => set("mix", { modoSelecao: v })}
            options={[
              ["capitaes", "Como entraram (Participar / Trocar)"],
              ["balanceado", "Balancear automaticamente ao iniciar"],
              ["aleatorio", "Embaralhar ao iniciar"],
            ]}
            disabled={ro}
          />
        </Field>
        <Field label="Escolha do mapa" htmlFor="mapa">
          <Opcoes
            id="mapa"
            value={form.mix.modoMapa}
            onChange={(v) => set("mix", { modoMapa: v })}
            options={[
              ["votacao", "Votação dos jogadores"],
              ["capitaes", "Capitães (pick/ban)"],
              ["aleatorio", "Sorteio"],
            ]}
            disabled={ro}
          />
        </Field>
        <Field label="Tempo para aceitar (s)" htmlFor="tempo" hint="15 a 600.">
          <Input id="tempo" type="number" min={15} max={600} value={form.mix.tempoAceitarSeg} onChange={(e) => set("mix", { tempoAceitarSeg: Number(e.target.value) })} disabled={ro} />
        </Field>
        <Field label="Peso do rank da Riot no balanceamento" htmlFor="peso" hint="Força = pontos do mix + tier × peso (Ferro 1 = 3 … Radiante = 27). 0 = só os pontos.">
          <Input id="peso" type="number" min={0} max={100} value={form.mix.pesoRank} onChange={(e) => set("mix", { pesoRank: Number(e.target.value) })} disabled={ro} />
        </Field>
        <Field label="Quem pode iniciar o mix" htmlFor="quem">
          <Opcoes
            id="quem"
            value={form.mix.quemInicia}
            onChange={(v) => set("mix", { quemInicia: v })}
            options={[
              ["jogadores", "Qualquer jogador da fila (ou staff)"],
              ["staff", "Só a staff"],
            ]}
            disabled={ro}
          />
        </Field>
        <SwitchRow id="voz" label="Criar canais de voz" checked={form.mix.criarCanaisVoz} onChange={(v) => set("mix", { criarCanaisVoz: v })} disabled={ro} />
        <SwitchRow id="mover" label="Mover jogadores" checked={form.mix.moverJogadores} onChange={(v) => set("mix", { moverJogadores: v })} disabled={ro} />
      </FormSection>

      <section className="flex flex-col gap-4 rounded-2xl border border-border/50 bg-card/40 p-5 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <Globe className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="pt-0.5 text-2xl font-display uppercase leading-none tracking-wide">Ranking na web</h2>
            <p className="text-sm text-muted-foreground/70">
              {form.rankingPublico
                ? "Público: qualquer pessoa com o link vê o ranking deste servidor na página /rank."
                : "Privado: só quem joga mix aqui (logado com o Discord) e a staff veem o ranking na página /rank."}
            </p>
          </div>
        </div>
        <label htmlFor="rank-publico" className="flex shrink-0 items-center gap-3 rounded-xl border border-border/50 bg-background/40 px-4 py-2.5 text-sm font-medium">
          {form.rankingPublico ? "Público" : "Privado"}
          <Switch id="rank-publico" checked={form.rankingPublico} disabled={ro} onCheckedChange={(v) => setForm((f) => (f ? { ...f, rankingPublico: v } : f))} />
        </label>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-border/50 bg-card/40 p-5 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
            {form.pontosPersonalizados ? <SlidersHorizontal className="size-5" /> : <Globe className="size-5" />}
          </span>
          <div className="min-w-0">
            <h2 className="pt-0.5 text-2xl font-display uppercase leading-none tracking-wide">Pontos e ranking</h2>
            <p className="text-sm text-muted-foreground/70">
              {form.pontosPersonalizados
                ? "Este servidor usa regras próprias de ELO, bônus e ranking."
                : "Seguindo o padrão global definido pelo dono do bot. Mudanças no padrão valem aqui na hora."}
            </p>
          </div>
        </div>
        <label htmlFor="personalizar" className="flex shrink-0 items-center gap-3 rounded-xl border border-border/50 bg-background/40 px-4 py-2.5 text-sm font-medium">
          Personalizar neste servidor
          <Switch
            id="personalizar"
            checked={form.pontosPersonalizados}
            disabled={ro}
            onCheckedChange={(v) =>
              setForm((f) => (f ? { ...f, pontosPersonalizados: v, ...(v ? {} : { elo: { ...padrao.elo }, ranking: { ...padrao.ranking } }) } : f))
            }
          />
        </label>
      </section>

      <div className={cn("space-y-6 transition-opacity", !form.pontosPersonalizados && "opacity-70")}>
        <RegrasPontos
          prefix="srv"
          elo={form.elo}
          ranking={form.ranking}
          disabled={ro || !form.pontosPersonalizados}
          onElo={(patch) => set("elo", patch)}
          onRanking={(patch) => set("ranking", patch)}
        />
      </div>

      <section className="rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm">
        <header className="border-b px-5 py-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <MapIcon className="size-4 text-primary" /> Pool de mapas
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {form.mix.mapas.length} de {maps.length} ativos. Pelo menos um precisa ficar ligado.
          </p>
        </header>
        <div className="flex flex-wrap gap-2 p-5">
          {maps.map((m) => {
            const on = form.mix.mapas.includes(m);
            return (
              <button
                key={m}
                type="button"
                aria-pressed={on}
                disabled={ro || (on && form.mix.mapas.length === 1)}
                onClick={() => set("mix", { mapas: on ? form.mix.mapas.filter((x) => x !== m) : [...form.mix.mapas, m] })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  on ? "border-primary/40 bg-primary/[0.07] shadow-[0_0_18px] shadow-primary/10 text-primary" : "text-muted-foreground hover:bg-primary/[0.08]"
                )}
              >
                {on && <Check className="size-3.5" />} {m}
              </button>
            );
          })}
        </div>
      </section>

      <SaveBar show={!ro && dirty} saving={saving} onSave={save} onReset={() => setForm(pick(data.config))} />
    </div>
  );
}
