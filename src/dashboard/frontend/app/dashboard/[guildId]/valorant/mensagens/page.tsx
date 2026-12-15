"use client";

import {
  AlertTriangle,
  Blocks,
  Eye,
  IdCard,
  ImageIcon,
  KeyRound,
  LayoutTemplate,
  Lock,
  MessageSquareText,
  RotateCcw,
  Search,
  Swords,
  Trophy,
  Type,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { SaveBar } from "@/components/dashboard/save-bar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import ComponentsV2Builder, { type SysBtn, type SysSelect } from "@/components/v2/components-v2-builder";
import { DiscordPreview, type PreviewCtx } from "@/components/v2/discord-preview";
import { TextComposer } from "@/components/v2/text-composer";
import { useValorant } from "@/components/valorant/shared";
import { useAuth } from "@/contexts/auth-context";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import type { MsgCatalog, RespostaDef, RespostaValor, V2 } from "@/lib/types";
import { cn } from "@/lib/utils";

type Sel = { tipo: "painel" | "resposta"; key: string };
const idDe = (s: Sel) => `${s.tipo}:${s.key}`;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const GRUPOS: { nome: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { nome: "Fila", icon: Users },
  { nome: "Mix", icon: Swords },
  { nome: "Resultado", icon: Trophy },
  { nome: "Conta Riot", icon: KeyRound },
  { nome: "Perfil e ranking", icon: IdCard },
  { nome: "Permissões", icon: Lock },
  { nome: "Erros", icon: AlertTriangle },
];
const IMAGEM_NOME = { entrada: "Card de entrada", perfil: "Card de perfil", ranking: "Card de ranking", riot: "Card do histórico na Riot" } as const;

const padraoDe = (d: RespostaDef): RespostaValor => (Array.isArray(d.padrao) ? { tipo: "v2", componentes: d.padrao } : d.padrao);

function textoDe(comps: V2[]): string {
  const out: string[] = [];
  const walk = (c: V2) => {
    if (c.type === 10 && c.content) out.push(c.content);
    for (const x of c.components ?? []) walk(x);
  };
  comps.forEach(walk);
  return out.join("\n").trim();
}

function paraV2(texto: string, def: RespostaDef): V2[] {
  return [
    {
      type: 17,
      accent_color: "{cor}",
      components: [...(texto ? [{ type: 10, content: texto }] : []), ...(def.imagem ? [{ type: 12, items: [{ media: { url: "{imagem}" } }] }] : [])],
    },
  ];
}

export default function MensagensPage() {
  const { api: base, can } = useValorant();
  const { branding } = useAuth();
  const { data, setData, loading, error } = useApi<MsgCatalog>(`${base}/mensagens`);
  const [sel, setSel] = useState<Sel>({ tipo: "painel", key: "fila" });
  const [drafts, setDrafts] = useState<Record<string, V2[] | RespostaValor>>({});
  const [busca, setBusca] = useState("");
  const [saving, setSaving] = useState(false);
  const readOnly = !can("config");

  const emojisBuilder = useMemo(
    () =>
      data
        ? [
            ...data.emojis.map((e) => ({ nome: e.name, id: e.id, formato: e.formato, url: e.url, animated: e.animated, label: e.label, grupo: e.grupo, pendente: !e.enviado })),
            ...Object.entries(data.emojisPadrao).map(([nome, formato]) => ({ nome, id: "", formato })),
          ]
        : [],
    [data]
  );
  const emojisBot = useMemo(() => (data ? data.emojis.map((e) => ({ nome: e.name, url: e.url, label: e.label, grupo: e.grupo, pendente: !e.enviado })) : []), [data]);
  const emojisPadrao = useMemo(() => (data ? Object.entries(data.emojisPadrao).map(([nome, formato]) => ({ nome, formato })) : []), [data]);

  if (error) return <EmptyState icon={MessageSquareText} title={error.message} />;
  if (loading || !data) return <Skeleton className="h-[680px] rounded-2xl" />;

  const salvoDe = (s: Sel): V2[] | RespostaValor =>
    s.tipo === "painel" ? (data.personalizadas[s.key] ?? data.mensagens[s.key]?.padrao ?? []) : (data.textosPersonalizados[s.key] ?? padraoDe(data.respostas[s.key]));
  const personalizada = (s: Sel) => (s.tipo === "painel" ? !!data.personalizadas[s.key] : s.key in data.textosPersonalizados);
  const pendente = (s: Sel) => !!drafts[idDe(s)] && !same(drafts[idDe(s)], salvoDe(s));

  const id = idDe(sel);
  const atual = drafts[id] ?? salvoDe(sel);
  const dirty = pendente(sel);
  const setDraft = (v: V2[] | RespostaValor) => setDrafts((d) => ({ ...d, [id]: v }));
  const descartar = () =>
    setDrafts((d) => {
      const n = { ...d };
      delete n[id];
      return n;
    });

  const painel = sel.tipo === "painel" ? data.mensagens[sel.key] : null;
  const resposta = sel.tipo === "resposta" ? data.respostas[sel.key] : null;
  const placeholders = painel?.placeholders ?? resposta?.placeholders ?? [];
  const modo: "texto" | "v2" = painel ? "v2" : typeof atual === "string" ? "texto" : "v2";
  const componentes: V2[] = painel ? (atual as V2[]) : typeof atual === "string" ? [] : (atual as { componentes: V2[] }).componentes;
  const imagemUrl = painel?.imagem ? `${base}/mensagens/${sel.key}/imagem` : resposta?.imagem ? `${base}/respostas/${sel.key}/imagem` : null;

  const ctx: PreviewCtx = {
    vars: { ...Object.fromEntries(placeholders.map((p) => [p.chave, p.exemplo])), cor: data.cor },
    emojis: data.emojis,
    emojisPadrao: data.emojisPadrao,
    imageUrl: imagemUrl,
    botName: branding?.nome ?? "Bot",
    botAvatar: branding?.avatar,
  };

  const trocarModo = (m: "texto" | "v2") => {
    if (!resposta || m === modo) return;
    if (m === "v2") setDraft({ tipo: "v2", componentes: paraV2(atual as string, resposta) });
    else setDraft(textoDe(componentes) || (typeof resposta.padrao === "string" ? resposta.padrao : ""));
  };

  async function salvar(restaurar = false) {
    setSaving(true);
    try {
      if (sel.tipo === "painel") {
        const template = restaurar ? null : (atual as V2[]);
        const r = await api<{ template: V2[] | null }>(`${base}/mensagens/${sel.key}`, { method: "PUT", body: { template } });
        setData((d) => {
          if (!d) return d;
          const personalizadas = { ...d.personalizadas };
          if (r.template) personalizadas[sel.key] = r.template;
          else delete personalizadas[sel.key];
          return { ...d, personalizadas };
        });
      } else {
        const def = data?.respostas[sel.key];
        const valor = restaurar || (def && same(atual, padraoDe(def))) ? null : atual;
        const r = await api<{ textos: Record<string, RespostaValor> }>(`${base}/textos`, { method: "PUT", body: { textos: { [sel.key]: valor } } });
        setData((d) => (d ? { ...d, textosPersonalizados: r.textos } : d));
      }
      descartar();
      toast.success(restaurar ? "Voltou para o padrão." : "Mensagem salva! O bot já usa a nova versão.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const q = busca.trim().toLowerCase();
  const casa = (...t: (string | null | undefined)[]) => !q || t.some((x) => x?.toLowerCase().includes(q));
  const paineis = Object.entries(data.mensagens).filter(([k, d]) => casa(d.nome, d.descricao, k));
  const respostasPorGrupo = GRUPOS.map((g) => ({
    ...g,
    itens: Object.entries(data.respostas).filter(([k, d]) => d.grupo === g.nome && casa(d.label, d.descricao, k, d.grupo)),
  })).filter((g) => g.itens.length);
  const totalPersonalizadas = Object.keys(data.personalizadas).length + Object.keys(data.textosPersonalizados).length;
  const total = Object.keys(data.mensagens).length + Object.keys(data.respostas).length;

  const Item = ({ s, titulo, v2, img }: { s: Sel; titulo: string; v2: boolean; img: boolean }) => {
    const ativo = idDe(s) === id;
    return (
      <button
        type="button"
        onClick={() => setSel(s)}
        className={cn(
          "group relative w-full rounded-lg px-3 py-2 text-left transition-colors",
          ativo ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-primary/[0.05] hover:text-foreground"
        )}
      >
        {ativo && <span className="absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary" />}
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{titulo}</span>
          {pendente(s) && <span className="size-1.5 shrink-0 rounded-full bg-amber-400" title="Alterações não salvas" />}
          {img && <ImageIcon className="size-3 shrink-0 opacity-50" />}
          <span className={cn("shrink-0 rounded px-1 text-[9px] font-bold tracking-wider", v2 ? "bg-violet-400/15 text-violet-300" : "bg-sky-400/10 text-sky-300/80")}>{v2 ? "V2" : "TXT"}</span>
          {personalizada(s) && <span className="size-1.5 shrink-0 rounded-full bg-primary shadow-[0_0_6px] shadow-primary" title="Personalizada" />}
        </span>
      </button>
    );
  };

  const tituloSel = painel?.nome ?? resposta?.label ?? sel.key;
  const descSel = painel?.descricao ?? resposta?.descricao ?? null;

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        eyebrow="Valorant"
        icon={MessageSquareText}
        title="Mensagens"
        description={`Todas as mensagens do bot neste servidor · ${total} no total · ${totalPersonalizadas} personalizada(s).`}
        actions={
          readOnly && (
            <Badge variant="secondary" className="gap-1">
              <Eye className="size-3" /> Somente leitura
            </Badge>
          )
        }
      />

      <div className="grid gap-5 xl:grid-cols-[290px_minmax(0,1fr)]">
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <div className="overflow-hidden rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm">
            <div className="border-b border-border/40 p-2.5">
              <div className="relative">
                <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar mensagem…" className="h-9 pl-8 text-sm" />
              </div>
            </div>
            <nav className="scrollbar-thin max-h-[calc(100dvh-260px)] space-y-4 overflow-y-auto p-2">
              {paineis.length > 0 && (
                <div>
                  <p className="flex items-center gap-1.5 px-2 pb-1 text-[10px] font-bold tracking-[0.18em] text-muted-foreground/50 uppercase">
                    <LayoutTemplate className="size-3" /> Painéis do mix
                  </p>
                  {paineis.map(([k, d]) => (
                    <Item key={k} s={{ tipo: "painel", key: k }} titulo={d.nome} v2 img={!!d.imagem} />
                  ))}
                </div>
              )}
              {respostasPorGrupo.map((g) => (
                <div key={g.nome}>
                  <p className="flex items-center gap-1.5 px-2 pb-1 text-[10px] font-bold tracking-[0.18em] text-muted-foreground/50 uppercase">
                    <g.icon className="size-3" /> {g.nome} <span className="ml-auto font-mono tracking-normal opacity-60">{g.itens.length}</span>
                  </p>
                  {g.itens.map(([k, d]) => {
                    const s: Sel = { tipo: "resposta", key: k };
                    const v = (drafts[idDe(s)] ?? data.textosPersonalizados[k] ?? padraoDe(d)) as RespostaValor;
                    return <Item key={k} s={s} titulo={d.label} v2={typeof v !== "string"} img={!!d.imagem} />;
                  })}
                </div>
              ))}
              {!paineis.length && !respostasPorGrupo.length && <p className="px-2 py-6 text-center text-xs text-muted-foreground">Nada encontrado.</p>}
            </nav>
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-border/50 bg-card/40 p-4 backdrop-blur-sm lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-[0.18em] text-primary/70 uppercase">{painel ? "Painel do mix" : resposta?.grupo}</p>
              <h2 className="truncate font-display text-2xl leading-none tracking-wide uppercase">{tituloSel}</h2>
              {descSel && <p className="mt-1 text-xs text-muted-foreground">{descSel}</p>}
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge variant="outline" className="gap-1 text-[10px]">
                  {placeholders.length} placeholders
                </Badge>
                {resposta && (
                  <Badge variant="outline" className="gap-1 text-[10px]">
                    <Eye className="size-3" /> Só quem clicou vê
                  </Badge>
                )}
                {(painel?.imagem || resposta?.imagem) && (
                  <Badge variant="outline" className="gap-1 text-[10px]">
                    <ImageIcon className="size-3" /> {resposta?.imagem ? IMAGEM_NOME[resposta.imagem] : "Imagem 16:9"}
                  </Badge>
                )}
                {painel && (
                  <Badge variant="outline" className="gap-1 text-[10px]">
                    <Blocks className="size-3" /> {Object.keys(painel.acoes).length} botões do sistema
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {resposta && (
                <div className="grid grid-cols-2 gap-0.5 rounded-xl border border-border/50 bg-background/40 p-0.5">
                  {(
                    [
                      ["texto", "Texto", Type],
                      ["v2", "Components V2", Blocks],
                    ] as const
                  ).map(([m, label, Icon]) => (
                    <button
                      key={m}
                      type="button"
                      disabled={readOnly || (m === "v2" && resposta.soTexto)}
                      title={m === "v2" && resposta.soTexto ? "Esta resposta acompanha um menu e só aceita texto" : undefined}
                      onClick={() => trocarModo(m)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                        modo === m ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Icon className="size-3.5" /> {label}
                    </button>
                  ))}
                </div>
              )}
              {!readOnly && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" disabled={saving || (!personalizada(sel) && !dirty)}>
                      <RotateCcw /> Padrão
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Voltar “{tituloSel}” para o padrão?</AlertDialogTitle>
                      <AlertDialogDescription>A versão personalizada deste servidor será apagada.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={() => salvar(true)}>Restaurar</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>

          <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_460px]">
            <div className={cn("min-w-0", readOnly && "pointer-events-none opacity-70")}>
              {modo === "texto" ? (
                <TextComposer
                  key={id}
                  value={atual as string}
                  onChange={(v) => setDraft(v)}
                  placeholders={placeholders}
                  emojisBot={emojisBot}
                  emojisPadrao={emojisPadrao}
                />
              ) : (
                <div className="space-y-2">
                  <ComponentsV2Builder
                    key={`${id}:${modo}`}
                    value={componentes}
                    onChange={(c) => setDraft(painel ? c : { tipo: "v2", componentes: c })}
                    mixMode
                    placeholders={placeholders.map((p) => ({ key: p.chave, description: `${p.descricao}${p.exemplo ? ` · ex.: ${p.exemplo}` : ""}` }))}
                    availableEmojis={emojisBuilder}
                    systemButtons={painel ? Object.entries(painel.acoes).map(([custom_id, label]): SysBtn => ({ custom_id, label: label.replace(/\s*\(staff\)$/, ""), style: 2, description: label })) : []}
                    systemSelects={painel ? Object.entries(painel.selects).map(([custom_id, label]): SysSelect => ({ custom_id, label, placeholder: label })) : []}
                    imageUrl={imagemUrl}
                  />
                  {resposta && (
                    <p className="px-1 text-[11px] text-muted-foreground/70">
                      Nas respostas só botões de link funcionam (as ações ficam nos painéis).{resposta.imagem && " Use {imagem} numa galeria para mostrar a imagem gerada."}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="min-w-0 2xl:sticky 2xl:top-20 2xl:self-start">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-[0.18em] text-muted-foreground/60 uppercase">
                <Eye className="size-3.5" /> Prévia · valores de exemplo
              </p>
              {modo === "texto" ? (
                <DiscordPreview content={atual as string} attachmentUrl={imagemUrl} ephemeral ctx={ctx} />
              ) : (
                <DiscordPreview components={componentes} ephemeral={!!resposta} ctx={ctx} />
              )}
            </div>
          </div>
        </div>
      </div>

      {!readOnly && <SaveBar show={dirty} saving={saving} onSave={() => salvar(false)} onReset={descartar} />}
    </div>
  );
}
