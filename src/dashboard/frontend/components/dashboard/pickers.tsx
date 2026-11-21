"use client";

import { Bot, Check, ChevronsUpDown, Folder, Hash, Loader2, Plus, Search, Volume2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api } from "@/lib/api";
import type { ChannelOption, RoleOption } from "@/lib/types";
import { cn } from "@/lib/utils";

const TRIGGER =
  "group flex h-11 w-full items-center gap-3 rounded-xl border border-dashed border-border/60 bg-background/30 px-3 text-left text-sm text-muted-foreground transition-all hover:border-primary/40 hover:bg-primary/[0.04] hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50";

function CheckCircle({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full border transition-all",
        on ? "border-primary bg-primary text-primary-foreground shadow-[0_0_12px] shadow-primary/40" : "border-border/70 text-transparent group-hover:border-primary/50"
      )}
    >
      <Check className="size-3 text-current" strokeWidth={3} />
    </span>
  );
}

function Footer({ count, onClear, onDone }: { count: number; onClear?: () => void; onDone: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-border/50 bg-muted/20 px-3 py-2">
      <span className="text-xs text-muted-foreground">{count === 0 ? "Nenhum selecionado" : `${count} selecionado${count === 1 ? "" : "s"}`}</span>
      <div className="flex items-center gap-1">
        {count > 0 && onClear && (
          <Button variant="ghost" size="xs" className="text-muted-foreground hover:text-destructive" onClick={onClear}>
            Limpar
          </Button>
        )}
        <Button size="xs" className="px-3" onClick={onDone}>
          Concluir
        </Button>
      </div>
    </div>
  );
}

function Empty({ text, hint }: { text: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-1 py-2">
      <Search className="size-5 text-muted-foreground/50" />
      <span className="text-sm text-muted-foreground">{text}</span>
      {hint && <span className="text-xs text-muted-foreground/70">{hint}</span>}
    </div>
  );
}

function Chip({ children, onRemove, label }: { children: React.ReactNode; onRemove?: () => void; label: string }) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border/50 bg-background/50 py-1 pl-2 text-sm", onRemove ? "pr-1" : "pr-2.5")}>
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive" aria-label={`Remover ${label}`}>
          <X className="size-3.5" />
        </button>
      )}
    </span>
  );
}

const CHANNEL_ICON = { text: Hash, voice: Volume2, category: Folder };

export function ChannelIcon({ type, className }: { type: ChannelOption["type"]; className?: string }) {
  const I = CHANNEL_ICON[type] ?? Hash;
  return <I className={className} />;
}

export function ChannelChip({ channel, onRemove }: { channel?: ChannelOption; onRemove?: () => void }) {
  if (!channel) return null;
  return (
    <Chip onRemove={onRemove} label={channel.name}>
      <ChannelIcon type={channel.type} className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{channel.name}</span>
    </Chip>
  );
}

export function ChannelPicker({
  channels,
  types,
  selected,
  onChange,
  multiple = false,
  placeholder = "Escolher canal",
  disabled,
  id,
}: {
  channels: ChannelOption[];
  types?: ChannelOption["type"][];
  selected: string[];
  onChange: (ids: string[]) => void;
  multiple?: boolean;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const lista = useMemo(() => channels.filter((c) => !types || types.includes(c.type)), [channels, types]);
  const categorias = useMemo(() => new Map(channels.filter((c) => c.type === "category").map((c) => [c.id, c.name])), [channels]);
  const grupos = useMemo(() => {
    const g = new Map<string, ChannelOption[]>();
    for (const c of lista) {
      const k = c.type === "category" ? "Categorias" : (categorias.get(c.parentId ?? "") ?? "Sem categoria");
      if (!g.has(k)) g.set(k, []);
      g.get(k)?.push(c);
    }
    return [...g.entries()];
  }, [lista, categorias]);
  const atual = !multiple ? lista.find((c) => c.id === selected[0]) : undefined;

  const toggle = (cid: string) => {
    if (!multiple) {
      onChange(selected[0] === cid ? [] : [cid]);
      setOpen(false);
      return;
    }
    onChange(selected.includes(cid) ? selected.filter((s) => s !== cid) : [...selected, cid]);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(TRIGGER, open && "border-solid border-primary/50 bg-primary/[0.04] text-foreground", atual && "border-solid text-foreground")}
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15 transition-transform group-hover:scale-105">
            {atual ? <ChannelIcon type={atual.type} className="size-3.5" /> : <Plus className="size-3.5" />}
          </span>
          <span className="flex-1 truncate">{atual ? atual.name : placeholder}</span>
          {multiple && selected.length > 0 && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">{selected.length}</span>}
          <ChevronsUpDown className="size-4 shrink-0 opacity-40" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) max-w-[420px] min-w-[300px] overflow-hidden p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar canal pelo nome ou ID..." />
          <CommandList className="max-h-80 py-1">
            <CommandEmpty>
              <Empty text="Nenhum canal encontrado" />
            </CommandEmpty>
            {grupos.map(([grupo, itens]) => (
              <CommandGroup key={grupo} heading={grupo}>
                {itens.map((c) => {
                  const on = selected.includes(c.id);
                  return (
                    <CommandItem key={c.id} value={`${c.name} ${c.id}`} onSelect={() => toggle(c.id)} className={cn("group mx-1 gap-3 rounded-lg px-2.5 py-2", on && "bg-primary/[0.07]")}>
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground">
                        <ChannelIcon type={c.type} className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                      <CheckCircle on={on} />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
        {multiple && <Footer count={selected.length} onClear={() => onChange([])} onDone={() => setOpen(false)} />}
      </PopoverContent>
    </Popover>
  );
}

export const roleColor = (c?: string) => (c && c !== "#000000" ? c : "var(--muted-foreground)");

export function RoleChip({ role, onRemove }: { role?: RoleOption; onRemove?: () => void }) {
  if (!role) return null;
  return (
    <Chip onRemove={onRemove} label={role.name}>
      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: roleColor(role.color) }} />
      <span className="truncate">{role.name}</span>
    </Chip>
  );
}

export function RolePicker({
  roles,
  selected,
  onChange,
  multiple = false,
  placeholder = "Escolher cargo",
  disabled,
  id,
}: {
  roles: RoleOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  multiple?: boolean;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const atual = !multiple ? roles.find((r) => r.id === selected[0]) : undefined;
  const marcados = roles.filter((r) => selected.includes(r.id));
  const resto = roles.filter((r) => !selected.includes(r.id));
  const toggle = (rid: string) => {
    if (!multiple) {
      onChange(selected[0] === rid ? [] : [rid]);
      setOpen(false);
      return;
    }
    onChange(selected.includes(rid) ? selected.filter((s) => s !== rid) : [...selected, rid]);
  };
  const item = (r: RoleOption) => {
    const on = selected.includes(r.id);
    const cor = roleColor(r.color);
    return (
      <CommandItem key={r.id} value={`${r.name} ${r.id}`} onSelect={() => toggle(r.id)} className={cn("group mx-1 gap-3 rounded-lg px-2.5 py-2", on && "bg-primary/[0.07]")}>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg ring-1 ring-white/5 ring-inset" style={{ backgroundColor: `color-mix(in oklch, ${cor} 14%, transparent)` }}>
          <span className="size-2.5 rounded-full" style={{ backgroundColor: cor, boxShadow: `0 0 10px ${cor}` }} />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.name}</span>
        <CheckCircle on={on} />
      </CommandItem>
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(TRIGGER, open && "border-solid border-primary/50 bg-primary/[0.04] text-foreground", atual && "border-solid text-foreground")}
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15 transition-transform group-hover:scale-105">
            {atual ? <span className="size-2.5 rounded-full" style={{ backgroundColor: roleColor(atual.color) }} /> : <Plus className="size-3.5" />}
          </span>
          <span className="flex-1 truncate">{atual ? atual.name : placeholder}</span>
          {multiple && selected.length > 0 && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">{selected.length}</span>}
          <ChevronsUpDown className="size-4 shrink-0 opacity-40" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) max-w-[420px] min-w-[320px] overflow-hidden p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar cargo pelo nome ou ID..." />
          <CommandList className="max-h-80 py-1">
            <CommandEmpty>
              <Empty text="Nenhum cargo encontrado" />
            </CommandEmpty>
            {multiple && marcados.length > 0 && <CommandGroup heading={`Selecionados · ${marcados.length}`}>{marcados.map(item)}</CommandGroup>}
            <CommandGroup heading={multiple && marcados.length ? "Outros cargos" : "Cargos"}>{(multiple ? resto : roles).map(item)}</CommandGroup>
          </CommandList>
        </Command>
        {multiple && <Footer count={selected.length} onClear={() => onChange([])} onDone={() => setOpen(false)} />}
      </PopoverContent>
    </Popover>
  );
}

export type UserOption = {
  id: string;
  nome: string;
  username?: string | null;
  avatar: string | null;
  bot?: boolean;
  noServidor?: boolean;
  extra?: string | null;
};

function UserAvatar({ u, className }: { u: Pick<UserOption, "avatar" | "nome">; className?: string }) {
  return u.avatar ? (
    <img src={u.avatar} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />
  ) : (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground", className)}>{u.nome.slice(0, 2).toUpperCase()}</span>
  );
}

export function UserChip({ user, onRemove }: { user: UserOption; onRemove?: () => void }) {
  return (
    <Chip onRemove={onRemove} label={user.nome}>
      <UserAvatar u={user} className="-ml-0.5 size-5" />
      <span className="truncate">{user.nome}</span>
      {user.bot && <span className="rounded bg-primary/15 px-1 text-[10px] font-semibold text-primary">BOT</span>}
    </Chip>
  );
}

const SEM_USUARIOS: UserOption[] = [];

export function UserPicker({
  selected,
  known = SEM_USUARIOS,
  onChange,
  searchUrl,
  multiple = false,
  placeholder = "Escolher usuário",
  emptyHint = "Fora do servidor? Cole o ID da conta.",
  disabled,
  id,
}: {
  selected: string[];
  known?: UserOption[];
  onChange: (ids: string[], users: UserOption[]) => void;
  searchUrl: string;
  multiple?: boolean;
  placeholder?: string;
  emptyHint?: string;
  disabled?: boolean;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [cache, setCache] = useState<Map<string, UserOption>>(() => new Map(known.map((u) => [u.id, u])));

  useEffect(() => {
    if (!known.length) return;
    setCache((c) => {
      if (known.every((u) => c.get(u.id) === u)) return c;
      const n = new Map(c);
      for (const u of known) n.set(u.id, u);
      return n;
    });
  }, [known]);

  useEffect(() => {
    if (!open) return;
    let cancelado = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const sep = searchUrl.includes("?") ? "&" : "?";
        const r = await api<{ usuarios: UserOption[] }>(`${searchUrl}${sep}q=${encodeURIComponent(q.trim())}`, { silent: true });
        if (!cancelado) setResults(r.usuarios ?? []);
      } catch {
        if (!cancelado) setResults([]);
      } finally {
        if (!cancelado) setLoading(false);
      }
    }, 250);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [open, q, searchUrl]);

  const toggle = (u: UserOption) => {
    const n = new Map(cache);
    for (const r of results) n.set(r.id, r);
    n.set(u.id, u);
    setCache(n);
    if (!multiple) {
      const ids = selected[0] === u.id ? [] : [u.id];
      onChange(ids, ids.map((i) => n.get(i)).filter((x): x is UserOption => !!x));
      setOpen(false);
      return;
    }
    const ids = selected.includes(u.id) ? selected.filter((i) => i !== u.id) : [...selected, u.id];
    onChange(ids, ids.map((i) => n.get(i)).filter((x): x is UserOption => !!x));
  };
  const atual = !multiple && selected[0] ? cache.get(selected[0]) : undefined;

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setQ("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(TRIGGER, open && "border-solid border-primary/50 bg-primary/[0.04] text-foreground", atual && "border-solid text-foreground")}
        >
          {atual ? (
            <UserAvatar u={atual} className="size-6" />
          ) : (
            <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15 transition-transform group-hover:scale-105">
              <Plus className="size-3.5" />
            </span>
          )}
          <span className="flex-1 truncate">{atual ? atual.nome : placeholder}</span>
          {atual?.extra && <span className="hidden truncate text-xs text-muted-foreground sm:inline">{atual.extra}</span>}
          {multiple && selected.length > 0 && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">{selected.length}</span>}
          <ChevronsUpDown className="size-4 shrink-0 opacity-40" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) max-w-[440px] min-w-[320px] overflow-hidden p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Buscar por nome ou colar o ID..." />
          <CommandList className="max-h-80 py-1">
            {loading && !results.length ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Buscando...
              </div>
            ) : (
              <CommandEmpty>
                <Empty text="Ninguém encontrado" hint={emptyHint} />
              </CommandEmpty>
            )}
            {results.length > 0 && (
              <CommandGroup heading={q.trim() ? "Resultados" : "Sugestões"}>
                {results.map((u) => {
                  const on = selected.includes(u.id);
                  return (
                    <CommandItem key={u.id} value={u.id} onSelect={() => toggle(u)} className={cn("group mx-1 gap-3 rounded-lg px-2.5 py-2", on && "bg-primary/[0.07]")}>
                      <UserAvatar u={u} className="size-7" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{u.nome}</span>
                        <span className="block truncate text-[11px] text-muted-foreground/70">{u.extra ?? (u.username ? `@${u.username}` : u.id)}</span>
                      </span>
                      {u.bot && (
                        <span className="flex shrink-0 items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary ring-1 ring-primary/20 ring-inset">
                          <Bot className="size-3" /> bot
                        </span>
                      )}
                      {u.noServidor === false && (
                        <span className="shrink-0 rounded-md bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-400 ring-1 ring-amber-400/20 ring-inset">fora do servidor</span>
                      )}
                      <CheckCircle on={on} />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
        {multiple && <Footer count={selected.length} onClear={() => onChange([], [])} onDone={() => setOpen(false)} />}
      </PopoverContent>
    </Popover>
  );
}
