"use client";

import { AlertTriangle, Check, Loader2, Save, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { IconPill } from "./kit";

export function SaveBar({ show, saving, onSave, onReset }: { show: boolean; saving: boolean; onSave: () => void | Promise<void>; onReset: () => void }) {
  const [montado, setMontado] = useState(show);
  const [salvo, setSalvo] = useState(false);
  const wasSaving = useRef(false);
  const visivel = show || salvo;

  useEffect(() => {
    if (wasSaving.current && !saving && !show) {
      setSalvo(true);
      const t = setTimeout(() => setSalvo(false), 1300);
      return () => clearTimeout(t);
    }
    wasSaving.current = saving;
  }, [saving, show]);

  useEffect(() => {
    if (visivel) {
      setMontado(true);
      return;
    }
    const t = setTimeout(() => setMontado(false), 300);
    return () => clearTimeout(t);
  }, [visivel]);

  const saveRef = useRef(onSave);
  saveRef.current = onSave;
  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!saving) saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show, saving]);

  if (!montado) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-3 md:p-5 md:pl-[calc(var(--sidebar-w,0px)+1.25rem)]">
      <div
        aria-live="polite"
        className={cn(
          "pointer-events-auto flex w-full max-w-3xl flex-col gap-3 rounded-2xl border bg-background/90 p-3 shadow-2xl backdrop-blur-xl transition-all duration-300 ease-out sm:flex-row sm:items-center sm:justify-between sm:pl-4",
          salvo ? "border-primary/40 shadow-primary/10" : "border-border/60",
          visivel ? "translate-y-0 opacity-100" : "translate-y-[120%] opacity-0"
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <IconPill icon={salvo ? Check : AlertTriangle} tone={salvo ? "primary" : "amber"} />
          <div className="min-w-0">
            <p className="text-sm font-medium">{salvo ? "Alterações salvas!" : "Você tem alterações não salvas"}</p>
            {!salvo && (
              <p className="text-xs text-muted-foreground">
                Salve ou descarte antes de sair · <kbd className="font-sans">Ctrl+S</kbd>
              </p>
            )}
          </div>
        </div>
        {!salvo && (
          <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
            <Button variant="ghost" size="sm" onClick={onReset} disabled={saving} className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
              <X /> Descartar
            </Button>
            <Button size="sm" onClick={() => onSave()} disabled={saving} className="min-w-28">
              {saving ? <Loader2 className="animate-spin" /> : <Save />} {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export function FormSection({
  icon: Icon,
  title,
  description,
  action,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm", className)}>
      <header className="flex items-center justify-between gap-3 border-b border-border/40 p-5">
        <div className="flex min-w-0 items-center gap-3">
          <IconPill icon={Icon} />
          <div className="min-w-0">
            <h2 className="pt-0.5 text-2xl font-display uppercase leading-none tracking-wide">{title}</h2>
            {description && <p className="text-xs leading-relaxed text-muted-foreground/70">{description}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className="grid gap-5 p-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}
