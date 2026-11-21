"use client";

import { Bold, Code, Heading2, Heading3, Italic, List, ListCollapse, Quote, Strikethrough, Underline } from "lucide-react";
import { useRef } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { EmojiPicker, type EmojiItem, copiar } from "./emoji-picker";

export type Placeholder = { chave: string; descricao: string; exemplo: string };

export function PlaceholderChips({ placeholders, onPick }: { placeholders: Placeholder[]; onPick?: (token: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {placeholders.map((p) => (
        <Tooltip key={p.chave}>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={(e) => (onPick && !(e.ctrlKey || e.metaKey) ? onPick(`{${p.chave}}`) : copiar(`{${p.chave}}`))}
              className="rounded-md border border-sky-400/20 bg-sky-400/10 px-2 py-0.5 font-mono text-[11px] text-sky-300 transition-colors hover:bg-sky-400/20"
            >
              {`{${p.chave}}`}
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-64">
            <p className="text-xs font-medium">{p.descricao}</p>
            {p.exemplo && <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">ex.: {p.exemplo}</p>}
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

export function TextComposer({
  value,
  onChange,
  placeholders,
  emojisBot,
  emojisPadrao,
  maxLength = 1800,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholders: Placeholder[];
  emojisBot: EmojiItem[];
  emojisPadrao: EmojiItem[];
  maxLength?: number;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const inserir = (antes: string, depois = "", prefixoLinha = false) => {
    const el = ref.current;
    const ini = el?.selectionStart ?? value.length;
    const fim = el?.selectionEnd ?? value.length;
    let novo: string;
    let cursor: number;
    if (prefixoLinha) {
      const inicioLinha = value.lastIndexOf("\n", ini - 1) + 1;
      novo = value.slice(0, inicioLinha) + antes + value.slice(inicioLinha);
      cursor = fim + antes.length;
    } else {
      const sel = value.slice(ini, fim);
      novo = value.slice(0, ini) + antes + sel + depois + value.slice(fim);
      cursor = ini + antes.length + sel.length + (sel ? depois.length : 0);
    }
    onChange(novo.slice(0, maxLength));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(cursor, cursor);
    });
  };

  const ferramentas: [React.ComponentType<{ className?: string }>, string, () => void][] = [
    [Bold, "Negrito", () => inserir("**", "**")],
    [Italic, "Itálico", () => inserir("*", "*")],
    [Underline, "Sublinhado", () => inserir("__", "__")],
    [Strikethrough, "Riscado", () => inserir("~~", "~~")],
    [Code, "Código", () => inserir("`", "`")],
    [Heading2, "Título", () => inserir("## ", "", true)],
    [Heading3, "Subtítulo", () => inserir("### ", "", true)],
    [ListCollapse, "Texto pequeno (-#)", () => inserir("-# ", "", true)],
    [Quote, "Citação", () => inserir("> ", "", true)],
    [List, "Lista", () => inserir("- ", "", true)],
  ];

  return (
    <div className={cn("space-y-3", disabled && "pointer-events-none opacity-70")}>
      <div className="overflow-hidden rounded-xl border border-border/60 bg-[#2b2d31]/70 focus-within:border-primary/50">
        <div className="flex flex-wrap items-center gap-0.5 border-b border-border/40 px-1.5 py-1">
          {ferramentas.map(([Icon, label, fn]) => (
            <Tooltip key={label}>
              <TooltipTrigger asChild>
                <button type="button" onClick={fn} className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground">
                  <Icon className="size-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{label}</TooltipContent>
            </Tooltip>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          <EmojiPicker bot={emojisBot} padrao={emojisPadrao} onPick={(t) => inserir(t)} />
          <span className={cn("ml-auto pr-1 text-[11px] tabular-nums", value.length > maxLength * 0.9 ? "text-amber-400" : "text-muted-foreground")}>
            {value.length}/{maxLength}
          </span>
        </div>
        <textarea
          ref={ref}
          value={value}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          rows={5}
          spellCheck={false}
          placeholder="Texto com **markdown** do Discord, {placeholders} e {emoji:nome}…"
          className="block min-h-[140px] w-full resize-y bg-transparent px-3 py-2.5 font-mono text-[13px] leading-relaxed text-[#dbdee1] outline-none placeholder:text-muted-foreground/40"
        />
      </div>
      <div className="rounded-xl border border-border/40 bg-card/30 p-3">
        <p className="mb-2 text-[10px] font-bold tracking-[0.18em] text-sky-300/80 uppercase">Placeholders · clique insere · Ctrl+clique copia</p>
        <PlaceholderChips placeholders={placeholders} onPick={(t) => inserir(t)} />
      </div>
    </div>
  );
}
