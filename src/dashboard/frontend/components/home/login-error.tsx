"use client";

import { CircleAlert } from "lucide-react";
import { useSearchParams } from "next/navigation";

const MESSAGES: Record<string, string> = {
  nao_autorizado: "Sua conta não tem acesso a este painel. Peça a um dono para te adicionar.",
  acesso_revogado: "Seu acesso ao painel foi removido.",
  sessao: "Sua sessão expirou. Entre novamente.",
  state_invalido: "A verificação do login falhou. Tente de novo.",
  cancelado: "Login cancelado.",
  falha_discord: "Não foi possível falar com o Discord. Tente de novo em instantes.",
};

export function LoginError() {
  const erro = useSearchParams().get("erro");
  if (!erro) return null;
  return (
    <p
      role="alert"
      className="flex max-w-md items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-left text-sm text-destructive-foreground"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
      {MESSAGES[erro] ?? "Não foi possível entrar."}
    </p>
  );
}
