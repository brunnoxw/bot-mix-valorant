"use client";

import { Check, Crown, Eye, ImageIcon, Loader2, Maximize2, Wand2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { SaveBar } from "@/components/dashboard/save-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useValorant } from "@/components/valorant/shared";
import { useApi } from "@/hooks/use-api";
import { api as call, errorMessage } from "@/lib/api";
import type { ValConfigResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

type Estilo = "classico" | "esports" | "vidro" | "tatico" | "poster" | "limpo";
type Tipo = "fila" | "entrada" | "veto" | "partida" | "resultado" | "ranking" | "perfil";
type Visual = Record<Tipo, Estilo>;

const ESTILOS: { id: Estilo; nome: string; desc: string; cores: string[]; claro?: boolean }[] = [
  { id: "classico", nome: "Clássico", desc: "Painéis arredondados com brilho", cores: ["#0A0E13", "#151E29", "#FF4655", "#3DB2FF"] },
  { id: "esports", nome: "E-sports", desc: "Transmissão: placas inclinadas", cores: ["#0A0C10", "#12151C", "#FF4655", "#3DB2FF"] },
  { id: "vidro", nome: "Vidro", desc: "Vidro fosco e cantos redondos", cores: ["#1B1F3A", "#3B3F66", "#FF4655", "#7C5CFF"] },
  { id: "tatico", nome: "Tático", desc: "HUD do jogo: cantos cortados, sem brilho", cores: ["#0F1923", "#1D2B39", "#ECE8E1", "#FF4655"] },
  { id: "poster", nome: "Pôster", desc: "Claro: papel creme, tinta preta e vermelho", cores: ["#ECE8E1", "#F7F4EE", "#0F1923", "#FF4655"], claro: true },
  { id: "limpo", nome: "Limpo", desc: "Minimalista escuro, sem enfeites", cores: ["#111317", "#23272F", "#F3F4F6", "#FF4655"] },
];
const NOME_ESTILO = Object.fromEntries(ESTILOS.map((e) => [e.id, e.nome])) as Record<Estilo, string>;

const TIPOS: { id: Tipo; nome: string; desc: string }[] = [
  { id: "fila", nome: "Fila do mix", desc: "Painel da fila com os dois times." },
  { id: "entrada", nome: "Entrada na fila", desc: "Card que o jogador recebe ao clicar em Participar." },
  { id: "veto", nome: "Veto / votação", desc: "Escolha do mapa." },
  { id: "partida", nome: "Em jogo", desc: "Times e mapa com a partida rolando." },
  { id: "resultado", nome: "Resultado", desc: "Placar, K/D/A, ACS e pontos de cada um." },
  { id: "ranking", nome: "Ranking", desc: "Top 3 no pódio + lista até o 10º." },
  { id: "perfil", nome: "Perfil", desc: "Card de perfil. O jogador ainda escolhe o layout com /valorant estilo." },
];

const PADRAO: Visual = { fila: "classico", entrada: "classico", veto: "classico", partida: "classico", resultado: "classico", ranking: "classico", perfil: "classico" };

type Carga = "carregando" | "ok" | "erro";

function Thumb({ src, alt, className, fundo, prioridade }: { src: string; alt: string; className?: string; fundo?: string; prioridade?: boolean }) {
  const [estado, setEstado] = useState<{ src: string; carga: Carga }>({ src, carga: "carregando" });
  const carga: Carga = estado.src === src ? estado.carga : "carregando";
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth > 0) setEstado({ src, carga: "ok" });
  }, [src]);
  return (
    <div className={cn("relative aspect-video w-full overflow-hidden rounded-lg bg-muted/40", className)}>
      {fundo && <img src={fundo} alt="" aria-hidden className="absolute inset-0 size-full object-cover" />}
      {carga === "carregando" && !fundo && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {carga === "carregando" && fundo && <Loader2 className="absolute top-2 right-2 size-4 animate-spin text-white/80 drop-shadow" />}
      {carga === "erro" && <div className="absolute inset-0 flex items-center justify-center bg-muted/60 text-xs text-muted-foreground">Sem prévia agora</div>}
      <img
        ref={ref}
        src={src}
        alt={alt}
        loading={prioridade ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={prioridade ? "high" : "auto"}
        onLoad={() => setEstado({ src, carga: "ok" })}
        onError={() => setEstado({ src, carga: "erro" })}
        className={cn("relative size-full object-cover transition-opacity duration-200", carga === "ok" ? "opacity-100" : "opacity-0")}
      />
    </div>
  );
}

function Amostra({ cores, className }: { cores: string[]; className?: string }) {
  return (
    <span className={cn("flex h-3 overflow-hidden rounded-sm ring-1 ring-white/10", className)}>
      {cores.map((c) => (
        <span key={c} className="flex-1" style={{ background: c }} />
      ))}
    </span>
  );
}

export default function VisualPage() {
  const { api, can } = useValorant();
  const { data, setData, loading, error } = useApi<ValConfigResponse>(`${api}/config`);
  const [visual, setVisual] = useState<Visual>(PADRAO);
  const [tipo, setTipo] = useState<Tipo>("fila");
  const [vendo, setVendo] = useState<Estilo | null>(null);
  const [layout, setLayout] = useState<"classico" | "vitrine" | "minimal">("classico");
  const [vip, setVip] = useState(true);
  const [saving, setSaving] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const salvo = useMemo<Visual>(() => ({ ...PADRAO, ...((data?.config as unknown as { visual?: Partial<Visual> })?.visual ?? {}) }), [data]);

  useEffect(() => setVisual(salvo), [salvo]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: ao trocar de imagem, volta a mostrar o estilo escolhido
  useEffect(() => setVendo(null), [tipo]);
  const dirty = JSON.stringify(visual) !== JSON.stringify(salvo);
  const ro = !can("config");

  if (error) return <EmptyState icon={ImageIcon} title={error.message} />;
  if (loading || !data) return <Skeleton className="h-[600px] rounded-2xl" />;

  async function save() {
    setSaving(true);
    try {
      const { config } = await call<{ config: ValConfigResponse["config"] }>(`${api}/config`, { method: "PUT", body: { visual } });
      setData((d) => (d ? { ...d, config } : d));
      toast.success("Visual salvo. As próximas imagens já saem no estilo novo.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const src = (t: Tipo, e: Estilo, extra = "") => `${api}/galeria/${t}.jpg?estilo=${e}&vip=${vip ? 1 : 0}${extra}`;
  const extra = tipo === "perfil" ? `&layout=${layout}` : "";
  const atual = vendo ?? visual[tipo];
  const tipoInfo = TIPOS.find((t) => t.id === tipo) ?? TIPOS[0];
  const todosIguais = (e: Estilo) => TIPOS.every((t) => visual[t.id] === e);
  const escolher = (e: Estilo) => {
    if (ro) return;
    setVisual((v) => ({ ...v, [tipo]: e }));
    setVendo(null);
  };

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        eyebrow="Valorant"
        icon={ImageIcon}
        title="Visual das imagens"
        description="6 estilos para cada imagem do bot. As prévias usam dados de exemplo com o nome e a cor do seu servidor."
        actions={
          <label htmlFor="vip" className="flex items-center gap-3 rounded-lg border border-border/50 bg-card/40 px-4 py-2 text-sm">
            <Crown className="size-4 text-amber-400" /> Jogadores VIP (com background)
            <Switch id="vip" checked={vip} onCheckedChange={setVip} />
          </label>
        }
      />

      <section className="rounded-2xl border border-border/50 bg-card/40 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Wand2 className="size-4 text-primary" />
          <h2 className="font-display text-xl leading-none tracking-wide uppercase">Usar um estilo em todas as imagens</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {ESTILOS.map((e) => {
            const on = todosIguais(e.id);
            return (
              <button
                key={e.id}
                type="button"
                disabled={ro}
                onClick={() => setVisual(Object.fromEntries(TIPOS.map((t) => [t.id, e.id])) as Visual)}
                className={cn(
                  "group rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed",
                  on ? "border-primary/70 bg-primary/[0.08]" : "border-border/50 hover:border-primary/40 hover:bg-primary/[0.03]"
                )}
              >
                <Amostra cores={e.cores} />
                <span className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
                  {e.nome}
                  {on && <Check className="size-3.5 text-primary" strokeWidth={3} />}
                  {e.claro && <span className="rounded bg-amber-200/15 px-1 text-[10px] font-medium text-amber-200">claro</span>}
                </span>
                <span className="block text-xs leading-snug text-muted-foreground">{e.desc}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <nav className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label="Imagens do bot">
          {TIPOS.map((t) => {
            const on = tipo === t.id;
            const est = ESTILOS.find((e) => e.id === visual[t.id]) ?? ESTILOS[0];
            const mudou = visual[t.id] !== salvo[t.id];
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTipo(t.id)}
                className={cn(
                  "flex min-w-[170px] items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors lg:min-w-0",
                  on ? "border-primary/60 bg-primary/[0.07]" : "border-border/40 bg-card/30 hover:border-primary/30"
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {t.nome}
                    {mudou && <span className="size-1.5 rounded-full bg-amber-400" title="Não salvo" />}
                  </span>
                  <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <Amostra cores={est.cores} className="h-2 w-10" />
                    {est.nome}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 space-y-4 rounded-2xl border border-border/50 bg-card/40 p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl leading-none tracking-wide uppercase">{tipoInfo.nome}</h2>
              <p className="text-sm text-muted-foreground/80">{tipoInfo.desc}</p>
            </div>
            <div className="flex items-center gap-2">
              {ro && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Eye className="size-3" /> somente leitura
                </span>
              )}
              {tipo === "perfil" && (
                <div className="flex rounded-lg border border-border/50 p-0.5 text-xs">
                  {(["classico", "vitrine", "minimal"] as const).map((l) => (
                    <button key={l} type="button" onClick={() => setLayout(l)} className={cn("rounded-md px-2.5 py-1 capitalize", layout === l ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}>
                      {l === "classico" ? "Clássico" : l}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="relative">
            <button type="button" className="group block w-full cursor-zoom-in" onClick={() => setZoom(src(tipo, atual, extra))} aria-label="Ampliar">
              <Thumb src={src(tipo, atual, extra)} fundo={src(tipo, atual, `${extra}&mini=1`)} prioridade alt={`${tipoInfo.nome} · ${NOME_ESTILO[atual]}`} className="rounded-xl ring-1 ring-border/50" />
              <span className="absolute top-3 right-3 flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
                <Maximize2 className="size-3" /> ampliar
              </span>
            </button>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm">
                {vendo && vendo !== visual[tipo] ? (
                  <>
                    Vendo <b>{NOME_ESTILO[vendo]}</b> · em uso: {NOME_ESTILO[visual[tipo]]}
                  </>
                ) : (
                  <>
                    Em uso: <b>{NOME_ESTILO[visual[tipo]]}</b>
                  </>
                )}
              </p>
              {vendo && vendo !== visual[tipo] && !ro && (
                <button type="button" onClick={() => escolher(vendo)} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                  Usar {NOME_ESTILO[vendo]}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {ESTILOS.map((e) => {
              const emUso = visual[tipo] === e.id;
              const olhando = atual === e.id;
              return (
                <button
                  key={e.id}
                  type="button"
                  onMouseEnter={() => setVendo(e.id)}
                  onFocus={() => setVendo(e.id)}
                  onClick={() => escolher(e.id)}
                  className={cn("rounded-xl border p-1.5 text-left transition-colors", emUso ? "border-primary/70 bg-primary/[0.08]" : olhando ? "border-primary/35" : "border-border/40 hover:border-primary/30")}
                >
                  <Thumb src={src(tipo, e.id, `${extra}&mini=1`)} prioridade alt={e.nome} />
                  <span className="mt-1.5 flex items-center gap-1.5 px-1 text-xs font-semibold">
                    <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-full border", emUso ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                      {emUso && <Check className="size-2.5" strokeWidth={3} />}
                    </span>
                    {e.nome}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">Passe o mouse para ver em tamanho grande, clique para usar.</p>
        </div>
      </section>

      {zoom && (
        <button type="button" className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setZoom(null)} aria-label="Fechar">
          <img src={zoom} alt="" className="max-h-full max-w-full rounded-lg shadow-2xl" />
        </button>
      )}

      <SaveBar show={!ro && dirty} saving={saving} onSave={save} onReset={() => setVisual(salvo)} />
    </div>
  );
}
