"use client";

import { Crosshair } from "lucide-react";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/dashboard/page-header";
import { useAuth } from "@/contexts/auth-context";

export default function ValorantLayout({ children }: { children: React.ReactNode }) {
  const { guildId } = useParams<{ guildId: string }>();
  const { guild } = useAuth();
  const mod = guild(guildId)?.modulos.find((m) => m.slug === "valorant");
  if (!mod) {
    return <EmptyState icon={Crosshair} title="Valorant não está liberado aqui" description="O sistema não está ligado neste servidor ou você não tem acesso a ele." />;
  }
  return children;
}
