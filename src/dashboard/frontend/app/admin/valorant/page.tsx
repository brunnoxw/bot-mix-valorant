"use client";

import { Crosshair, Globe, Server, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Kpi } from "@/components/dashboard/kit";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { SaveBar } from "@/components/dashboard/save-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { CardPadrao } from "@/components/valorant/card-padrao";
import { RegrasPontos } from "@/components/valorant/regras-pontos";
import { useApi } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api";
import type { ValPadrao } from "@/lib/types";

type Resp = { padrao: ValPadrao; servidores: { total: number; personalizados: number; seguem: number } };
type Form = Pick<ValPadrao, "elo" | "ranking">;
const pick = (p: ValPadrao): Form => ({ elo: p.elo, ranking: p.ranking });

export default function AdminValorantPage() {
  const { data, setData, loading, error } = useApi<Resp>("/api/admin/valorant/padroes");
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(pick(data.padrao));
  }, [data]);
  const dirty = useMemo(() => !!data && !!form && JSON.stringify(pick(data.padrao)) !== JSON.stringify(form), [data, form]);

  if (error) return <EmptyState icon={Crosshair} title={error.message} />;
  if (loading || !data || !form) return <Skeleton className="h-[600px] rounded-2xl" />;

  async function save() {
    if (!form) return;
    setSaving(true);
    try {
      const { padrao } = await api<{ padrao: ValPadrao }>("/api/admin/valorant/padroes", { method: "PUT", body: form });
      setData((d) => (d ? { ...d, padrao } : d));
      toast.success("Padrão salvo. Os servidores que seguem o padrão já usam os novos valores.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        eyebrow="Admin · Sistemas"
        icon={Crosshair}
        title="Valorant · padrões"
        description="Regras de pontos e ranking que todos os servidores usam, até alguém personalizar na config do próprio servidor."
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Kpi icon={Server} label="Servidores" value={data.servidores.total} sub="com o Valorant configurado" />
        <Kpi icon={Globe} label="Seguem o padrão" value={data.servidores.seguem} sub="mudam junto com esta página" subTone="primary" />
        <Kpi icon={SlidersHorizontal} label="Personalizados" value={data.servidores.personalizados} sub="usam regras próprias" tone="amber" />
      </div>

      <CardPadrao atual={data.padrao.cardPadrao} onSaved={(padrao) => setData((d) => (d ? { ...d, padrao: { ...d.padrao, cardPadrao: padrao.cardPadrao } } : d))} />

      <RegrasPontos
        prefix="padrao"
        elo={form.elo}
        ranking={form.ranking}
        onElo={(patch) => setForm((f) => (f ? { ...f, elo: { ...f.elo, ...patch } } : f))}
        onRanking={(patch) => setForm((f) => (f ? { ...f, ranking: { ...f.ranking, ...patch } } : f))}
      />

      <SaveBar show={dirty} saving={saving} onSave={save} onReset={() => setForm(pick(data.padrao))} />
    </div>
  );
}
