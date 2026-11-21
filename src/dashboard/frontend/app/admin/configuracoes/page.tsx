"use client";

import { Construction, Palette, Radio, Server, Settings } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Field, SwitchRow } from "@/components/dashboard/form-fields";
import { PageHeader } from "@/components/dashboard/page-header";
import { FormSection, SaveBar } from "@/components/dashboard/save-bar";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import type { BotSettings } from "@/lib/types";

type Form = Pick<BotSettings, "marca" | "corEmbed" | "presenca" | "manutencao" | "servidores">;
const pick = (s: BotSettings): Form => ({ marca: s.marca, corEmbed: s.corEmbed, presenca: s.presenca, manutencao: s.manutencao, servidores: s.servidores });

const STATUS = [
  ["online", "🟢 Online"],
  ["idle", "🌙 Ausente"],
  ["dnd", "⛔ Não perturbe"],
  ["invisible", "⚫ Invisível"],
] as const;
const TIPOS = [
  ["Custom", "Status personalizado"],
  ["Playing", "Jogando"],
  ["Watching", "Assistindo"],
  ["Listening", "Ouvindo"],
  ["Competing", "Competindo em"],
] as const;

export default function ConfiguracoesPage() {
  const { refresh } = useAuth();
  const { data, setData, loading } = useApi<BotSettings>("/api/admin/configuracoes");
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(pick(data));
  }, [data]);
  const dirty = useMemo(() => !!data && !!form && JSON.stringify(pick(data)) !== JSON.stringify(form), [data, form]);

  if (loading || !data || !form) return <Skeleton className="h-[600px] rounded-xl" />;
  const set = <K extends keyof Form>(k: K, v: Partial<Form[K]> | Form[K]) =>
    setForm((f) => (f ? { ...f, [k]: typeof v === "object" && v !== null ? { ...(f[k] as object), ...v } : v } : f));

  async function save() {
    if (!form) return;
    setSaving(true);
    try {
      setData(await api<BotSettings>("/api/admin/configuracoes", { method: "PUT", body: form }));
      toast.success("Configurações salvas e aplicadas no bot.");
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pb-24">
      <PageHeader eyebrow="Admin · Sistema" icon={Settings} title="Configurações" description="Como o bot e o painel aparecem e se comportam em todos os servidores." />

      <FormSection icon={Palette} title="Marca" description="Nome exibido no painel e na página inicial. Vazio = usa o nome do bot no Discord.">
        <Field label="Nome" htmlFor="nome">
          <Input id="nome" value={form.marca.nome ?? ""} maxLength={40} placeholder="(nome do bot)" onChange={(e) => set("marca", { nome: e.target.value || null })} />
        </Field>
        <Field label="Cor padrão das embeds" htmlFor="cor">
          <div className="flex gap-2">
            <input type="color" aria-label="Escolher cor" value={form.corEmbed} onChange={(e) => set("corEmbed", e.target.value.toUpperCase())} className="h-10 w-12 shrink-0 cursor-pointer rounded-xl border border-border/60 bg-background/40 p-1" />
            <Input id="cor" value={form.corEmbed} maxLength={7} onChange={(e) => set("corEmbed", e.target.value)} className="font-mono" />
          </div>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Descrição (página inicial)" htmlFor="desc">
            <Textarea id="desc" rows={2} maxLength={160} value={form.marca.descricao} onChange={(e) => set("marca", { descricao: e.target.value })} />
          </Field>
        </div>
      </FormSection>

      <FormSection icon={Radio} title="Presença" description="Status que aparece no perfil do bot. Aplicado na hora.">
        <Field label="Status" htmlFor="st">
          <Select value={form.presenca.status} onValueChange={(v) => set("presenca", { status: v as Form["presenca"]["status"] })}>
            <SelectTrigger id="st" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS.map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Tipo de atividade" htmlFor="tipo">
          <Select value={form.presenca.tipo} onValueChange={(v) => set("presenca", { tipo: v as Form["presenca"]["tipo"] })}>
            <SelectTrigger id="tipo" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIPOS.map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Texto" htmlFor="txt" hint="Vazio = sem atividade.">
            <Input id="txt" value={form.presenca.texto} maxLength={120} onChange={(e) => set("presenca", { texto: e.target.value })} placeholder="ex.: organizando mix 🔫" />
          </Field>
        </div>
      </FormSection>

      <FormSection icon={Server} title="Servidores" description="Padrões para novos servidores.">
        <Field label="Dias de autorização padrão" htmlFor="dias" hint="Pré-selecionado ao autorizar. 0 = sem expiração.">
          <Input id="dias" type="number" min={0} max={3650} value={form.servidores.diasPadrao} onChange={(e) => set("servidores", { diasPadrao: Number(e.target.value) })} />
        </Field>
        <Field label="Sair de pendentes após (horas)" htmlFor="sair" hint="0 = nunca sai sozinho; o servidor fica pendente esperando você.">
          <Input id="sair" type="number" min={0} max={720} value={form.servidores.sairPendentesHoras} onChange={(e) => set("servidores", { sairPendentesHoras: Number(e.target.value) })} />
        </Field>
      </FormSection>

      <FormSection icon={Construction} title="Manutenção" description="Liga um aviso no painel e bloqueia os comandos para todos, menos os donos.">
        <SwitchRow id="manut" label="Modo manutenção" hint="Os donos continuam usando normalmente." checked={form.manutencao.ativa} onChange={(v) => set("manutencao", { ativa: v })} />
        <Field label="Mensagem para os usuários" htmlFor="msg">
          <Input id="msg" value={form.manutencao.mensagem} maxLength={200} onChange={(e) => set("manutencao", { mensagem: e.target.value })} />
        </Field>
      </FormSection>

      <SaveBar show={dirty} saving={saving} onSave={save} onReset={() => setForm(pick(data))} />
    </div>
  );
}
