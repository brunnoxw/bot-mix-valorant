"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";

export default function GuildLayout({ children }: { children: React.ReactNode }) {
  const { guildId } = useParams<{ guildId: string }>();
  const { guild, me } = useAuth();
  if (!guild(guildId)) {
    return (
      <EmptyState
        icon={Lock}
        title="Servidor indisponível"
        description={
          me?.isOwner
            ? "Este servidor não está ativo (pendente, expirado ou suspenso). Autorize pelo painel admin."
            : "Este servidor não está ativo ou você não tem acesso a ele."
        }
        action={
          <Button asChild variant="outline">
            <Link href={me?.isOwner ? `/admin/servidores/${guildId}` : "/dashboard"}>{me?.isOwner ? "Abrir no admin" : "Voltar"}</Link>
          </Button>
        }
      />
    );
  }
  return children;
}
