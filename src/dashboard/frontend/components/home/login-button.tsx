"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { DiscordIcon } from "@/components/brand/discord-icon";
import { cn } from "@/lib/utils";

export function LoginButton({ variant = "hero" }: { variant?: "hero" | "nav" }) {
  const [state, setState] = useState<"loading" | "in" | "out">("loading");

  useEffect(() => {
    fetch("/api/me", { credentials: "same-origin", cache: "no-store" })
      .then((r) => setState(r.ok ? "in" : "out"))
      .catch(() => setState("out"));
  }, []);

  const label = state === "in" ? "Abrir painel" : "Entrar com Discord";
  const icon = state === "loading" ? <Loader2 className="size-5 animate-spin" /> : state === "in" ? <ArrowRight className="size-5" /> : <DiscordIcon className="size-5" />;

  if (variant === "nav") {
    return (
      <a
        href="/auth/discord"
        aria-busy={state === "loading"}
        className="val-cut-sm inline-flex h-10 items-center gap-2 bg-primary px-4 font-display text-lg leading-none tracking-wider text-primary-foreground uppercase transition-colors hover:bg-primary/85 neon-glow"
      >
        {state === "in" ? <ArrowRight className="size-4" /> : <DiscordIcon className="size-4" />}
        <span className="pt-0.5">{state === "in" ? "Painel" : "Entrar"}</span>
      </a>
    );
  }

  return (
    <a href="/auth/discord" aria-busy={state === "loading"} className="val-btn group">
      <span className={cn("flex h-14 items-center gap-3 bg-primary px-8 font-display text-2xl leading-none tracking-wider text-primary-foreground uppercase transition-colors duration-300")}>
        {icon}
        <span className="pt-1">{label}</span>
      </span>
    </a>
  );
}
