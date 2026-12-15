"use client";

import { ChevronDown, Construction, Crown, LayoutGrid, Loader2, LogOut, Menu, ShieldHalf } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";
import { AmbientGlow } from "@/components/dashboard/kit";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/auth-context";
import { useApi } from "@/hooks/use-api";
import { avatarUrl, displayName, initials } from "@/lib/discord";
import type { AdminOverview } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SidebarContent } from "./app-sidebar";
import { type NavGroup, adminNav, guildNav, isActive } from "./nav";

const COLLAPSE_KEY = "painel:sidebar-recolhida";

export function Wordmark({ nome, className }: { nome: string; className?: string }) {
  const sp = nome.indexOf(" ");
  const [a, b] = sp > 0 ? [nome.slice(0, sp), nome.slice(sp)] : nome.length > 4 ? [nome.slice(0, 2), nome.slice(2)] : ["", nome];
  return (
    <span className={cn("truncate pt-1 font-display text-[1.7rem] leading-none tracking-wide uppercase", className)}>
      <span className="neon-text text-primary">{a}</span>
      <span className="text-foreground">{b}</span>
    </span>
  );
}

function Crumbs({ mode, groups }: { mode: "admin" | "guild"; groups: NavGroup[] }) {
  const pathname = usePathname();
  const { guildId } = useParams<{ guildId?: string }>();
  const { guild } = useAuth();
  const g = guild(guildId);
  const trail: { label: string; href?: string }[] = [mode === "admin" ? { label: "Admin", href: "/admin" } : { label: g?.name ?? "Servidores", href: g ? `/dashboard/${g.id}` : "/dashboard" }];
  for (const grp of groups) {
    const item = [...grp.items].reverse().find((i) => isActive(pathname, i));
    if (!item) continue;
    if (grp.color) trail.push({ label: grp.label, href: grp.items[0]?.href });
    if (item.href !== trail.at(-1)?.href) trail.push({ label: item.title, href: item.href });
    break;
  }
  return (
    <nav aria-label="Trilha" className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex">
      {trail.map((c, i) => (
        <Fragment key={`${c.label}-${i}`}>
          {i > 0 && <span className="text-muted-foreground/30">/</span>}
          {i === trail.length - 1 || !c.href ? (
            <span className="truncate font-medium text-foreground">{c.label}</span>
          ) : (
            <Link href={c.href} className="truncate text-muted-foreground transition-colors hover:text-primary">
              {c.label}
            </Link>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

function UserMenu({ mode }: { mode: "admin" | "guild" }) {
  const { me, logout } = useAuth();
  if (!me) return null;
  const nome = displayName(me.user);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-11 gap-2 rounded-xl border border-border/30 bg-card/40 px-2 hover:border-primary/30 hover:bg-primary/[0.06] sm:px-3">
          <Avatar className="size-7 ring-1 ring-primary/20">
            <AvatarImage src={avatarUrl(me.user, 64)} alt="" />
            <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">{initials(nome)}</AvatarFallback>
          </Avatar>
          <div className="hidden min-w-0 flex-col items-start md:flex">
            <span className="max-w-[140px] truncate text-sm font-semibold">{nome}</span>
            <span className="max-w-[140px] truncate text-xs font-normal text-muted-foreground">@{me.user.username}</span>
          </div>
          <ChevronDown className="size-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="end" sideOffset={10}>
        <DropdownMenuLabel className="p-2 font-normal">
          <div className="flex items-center gap-3">
            <Avatar className="size-10 ring-1 ring-primary/20">
              <AvatarImage src={avatarUrl(me.user, 64)} alt="" />
              <AvatarFallback className="bg-primary/15 text-sm font-bold text-primary">{initials(nome)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm leading-none font-semibold">{nome}</p>
              <p className="mt-1 truncate text-xs text-muted-foreground">@{me.user.username}</p>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1">
            {me.isOwner ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-primary uppercase">
                <Crown className="size-3" /> Dono
              </span>
            ) : (
              me.groups.map((g) => (
                <span key={g.id} className="rounded-full border px-2 py-0.5 text-[11px]" style={{ borderColor: `${g.color}55`, color: g.color }}>
                  {g.name}
                </span>
              ))
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {mode === "admin" ? (
          <DropdownMenuItem asChild>
            <Link href="/dashboard">
              <LayoutGrid className="text-primary" /> Painel dos servidores
            </Link>
          </DropdownMenuItem>
        ) : (
          me.isOwner && (
            <DropdownMenuItem asChild>
              <Link href="/admin">
                <ShieldHalf className="text-primary" /> Painel admin
              </Link>
            </DropdownMenuItem>
          )
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={logout} variant="destructive">
          <LogOut /> Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Shell({ mode, children }: { mode: "admin" | "guild"; children: React.ReactNode }) {
  const { me, loading, guild, branding } = useAuth();
  const { guildId } = useParams<{ guildId?: string }>();
  const pathname = usePathname();
  const { data: geral } = useApi<AdminOverview>(mode === "admin" && me?.isOwner ? "/api/admin/geral" : null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const g = guild(guildId);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
    }
    document.documentElement.style.setProperty("--sidebar-w", collapsed ? "72px" : "256px");
  }, [collapsed]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: dispara só na troca de rota
  useEffect(() => setMobileOpen(false), [pathname]);

  const groups = useMemo(() => {
    if (mode === "admin") return adminNav({ pendentes: geral?.servidores.pendente ?? 0 });
    return g ? guildNav(g) : [];
  }, [mode, geral, g]);

  if (loading || !me) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  const nome = branding?.nome ?? "Painel";

  return (
    <div className="min-h-dvh">
      <AmbientGlow />

      <header className="fixed inset-x-0 top-0 z-40 h-16 border-b border-primary/15 bg-background/80 shadow-sm shadow-primary/5 backdrop-blur-xl">
        <div className="flex h-full items-center gap-3 px-3 md:px-5">
          <Button variant="ghost" size="icon" className="size-10 rounded-xl hover:bg-primary/10 hover:text-primary md:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
            <Menu className="size-5" />
          </Button>
          <Link href={mode === "admin" ? "/admin" : "/dashboard"} className="flex min-w-0 shrink-0 items-center gap-2.5">
            {branding?.avatar && <img src={branding.avatar} alt="" className="size-8 rounded-xl ring-1 ring-primary/30" />}
            <Wordmark nome={nome} className="max-w-[160px]" />
            <span className="hidden items-center rounded-full border border-primary/15 bg-primary/[0.08] px-2 py-0.5 text-[9px] font-bold tracking-[0.18em] text-primary/80 uppercase sm:inline-flex">
              {mode === "admin" ? "Admin" : "Painel"}
            </span>
          </Link>
          <div className="mx-3 hidden h-6 w-px bg-border/50 lg:block" />
          <Crumbs mode={mode} groups={groups} />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {branding?.manutencao && (
              <Link
                href={me.isOwner ? "/admin/configuracoes" : "#"}
                className="hidden items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs font-medium text-amber-400 sm:flex"
              >
                <Construction className="size-3.5" /> Manutenção
              </Link>
            )}
            <UserMenu mode={mode} />
          </div>
        </div>
      </header>

      <aside className={cn("fixed top-16 bottom-0 left-0 z-30 hidden border-r border-sidebar-border transition-[width] duration-300 md:block", collapsed ? "w-[72px]" : "w-64")}>
        <SidebarContent mode={mode} groups={groups} collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px] max-w-[80vw] gap-0 p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <div className="flex h-16 shrink-0 items-center border-b border-sidebar-border px-5">
            <Wordmark nome={nome} />
          </div>
          <div className="min-h-0 flex-1">
            <SidebarContent mode={mode} groups={groups} onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <main className={cn("min-w-0 pt-16 transition-[padding] duration-300", collapsed ? "md:pl-[72px]" : "md:pl-64")}>
        <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">{children}</div>
      </main>
    </div>
  );
}

export { Shell as AppShell };
