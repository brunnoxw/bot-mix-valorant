"use client";

import { Check, ChevronsUpDown, Crown, LayoutGrid, PanelLeftClose, PanelLeftOpen, Server, ShieldHalf } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/auth-context";
import { initials } from "@/lib/discord";
import { cn } from "@/lib/utils";
import { type NavGroup, isActive } from "./nav";

function Tip({ show, label, children }: { show: boolean; label: string; children: React.ReactNode }) {
  if (!show) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function ContextCard({ mode, collapsed }: { mode: "admin" | "guild"; collapsed: boolean }) {
  const { me, guild, branding } = useAuth();
  const params = useParams<{ guildId?: string }>();
  const router = useRouter();

  if (mode === "admin") {
    const nome = branding?.nome ?? "Painel";
    return (
      <Tip show={collapsed} label={`${nome} · Admin`}>
        <Link
          href="/admin"
          className={cn(
            "flex items-center gap-3 rounded-xl border border-primary/15 bg-gradient-to-r from-primary/[0.09] via-card/40 to-transparent transition-colors hover:border-primary/30",
            collapsed ? "justify-center p-1.5" : "p-2.5"
          )}
        >
          <Avatar className="size-9 rounded-xl ring-1 ring-primary/30">
            <AvatarImage src={branding?.avatar ?? undefined} alt="" />
            <AvatarFallback className="rounded-xl bg-primary/15 text-primary">{initials(nome)}</AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold">{nome}</p>
              <p className="flex items-center gap-1 text-[10px] font-bold tracking-[0.18em] text-primary/80 uppercase">
                <Crown className="size-3" /> Admin
              </p>
            </div>
          )}
        </Link>
      </Tip>
    );
  }

  const atual = guild(params.guildId);
  const guilds = me?.guilds ?? [];
  return (
    <DropdownMenu>
      <Tip show={collapsed} label={atual?.name ?? "Escolher servidor"}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "group flex w-full items-center gap-3 rounded-xl border border-border/50 bg-card/40 text-left transition-colors hover:border-primary/30 hover:bg-primary/[0.04] data-[state=open]:border-primary/40",
              collapsed ? "justify-center p-1.5" : "p-2.5"
            )}
          >
            <Avatar className="size-9 rounded-xl ring-1 ring-border">
              <AvatarImage src={atual?.icon ?? undefined} alt="" />
              <AvatarFallback className="rounded-xl bg-primary/10 text-xs text-primary">{atual ? initials(atual.name) : <Server className="size-4" />}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-sm font-semibold">{atual?.name ?? "Escolher servidor"}</p>
                  <p className="truncate text-[11px] text-muted-foreground/70">{atual ? `${atual.modulos.length} sistema(s) ligado(s)` : `${guilds.length} disponível(is)`}</p>
                </div>
                <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground/60" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent className="w-64" align="start" side={collapsed ? "right" : "bottom"} sideOffset={8}>
        <DropdownMenuLabel className="text-[10px] font-bold tracking-[0.18em] text-muted-foreground/60 uppercase">Servidores</DropdownMenuLabel>
        {guilds.map((g, i) => (
          <DropdownMenuItem key={g.id} onClick={() => router.push(`/dashboard/${g.id}`)} className="gap-2.5 py-2">
            <Avatar className="size-7 rounded-lg">
              <AvatarImage src={g.icon ?? undefined} alt="" />
              <AvatarFallback className="rounded-lg text-[10px]">{initials(g.name)}</AvatarFallback>
            </Avatar>
            <span className="flex-1 truncate">{g.name}</span>
            {g.id === atual?.id ? <Check className="size-4 text-primary" /> : i < 9 && <DropdownMenuShortcut>{i + 1}</DropdownMenuShortcut>}
          </DropdownMenuItem>
        ))}
        {!guilds.length && <div className="px-2 py-3 text-sm text-muted-foreground">Nenhum servidor liberado.</div>}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/dashboard")} className="gap-2">
          <LayoutGrid className="size-4 text-primary" /> Ver todos os servidores
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NavGroups({ groups, collapsed, onNavigate }: { groups: NavGroup[]; collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {groups.map((g, gi) => (
        <div key={g.label} className="space-y-1">
          {collapsed ? (
            gi > 0 && <div className="mx-3 my-2 h-px bg-border/40" />
          ) : (
            <h3 className="flex items-center gap-2 px-3 pb-1 text-[10px] font-bold tracking-[0.18em] text-muted-foreground/40 uppercase">
              {g.color && <span className="size-1.5 rounded-full" style={{ background: g.color, boxShadow: `0 0 8px ${g.color}` }} />}
              {g.label}
            </h3>
          )}
          <div className="space-y-0.5">
            {g.items.map((item) => {
              const active = isActive(pathname, item);
              const main = gi === 0;
              return (
                <Tip key={item.href} show={collapsed} label={item.title}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "group relative flex items-center gap-3 transition-all",
                      collapsed ? "mx-auto size-10 justify-center rounded-xl" : cn("px-3", main ? "h-9 rounded-xl font-medium" : "h-8 rounded-lg"),
                      "text-sm",
                      active ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground/80 hover:bg-primary/[0.06] hover:text-foreground"
                    )}
                  >
                    {active && <span className={cn("absolute top-1/2 left-0 w-1 -translate-y-1/2 rounded-r-full bg-primary", main ? "h-5" : "h-4", collapsed && "-left-2.5")} />}
                    <item.icon className={cn("shrink-0 transition-colors", main || collapsed ? "size-4" : "size-3.5", active ? "text-primary" : "text-muted-foreground/50 group-hover:text-foreground")} />
                    {!collapsed && <span className="flex-1 truncate">{item.title}</span>}
                    {item.badge != null &&
                      (collapsed ? (
                        <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary shadow-[0_0_8px] shadow-primary" />
                      ) : (
                        <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-semibold text-primary tabular-nums">{item.badge}</span>
                      ))}
                  </Link>
                </Tip>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

export function SidebarContent({
  mode,
  groups,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: {
  mode: "admin" | "guild";
  groups: NavGroup[];
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}) {
  const { me } = useAuth();
  const toAdmin = mode === "guild";
  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className={cn("shrink-0 border-b border-sidebar-border", collapsed ? "p-2" : "p-3")}>
        <ContextCard mode={mode} collapsed={collapsed} />
      </div>
      <nav className={cn("scrollbar-thin flex-1 space-y-5 overflow-y-auto", collapsed ? "px-2 py-3" : "p-3")}>
        <NavGroups groups={groups} collapsed={collapsed} onNavigate={onNavigate} />
      </nav>
      <div className={cn("shrink-0 space-y-1.5 border-t border-sidebar-border", collapsed ? "p-2" : "p-3")}>
        {me?.isOwner && (
          <Tip show={collapsed} label={toAdmin ? "Painel admin" : "Painel dos servidores"}>
            <Link
              href={toAdmin ? "/admin" : "/dashboard"}
              onClick={onNavigate}
              className={cn(
                "flex h-9 items-center gap-3 rounded-xl border border-border/30 text-sm text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/[0.06] hover:text-primary",
                collapsed ? "justify-center" : "px-3"
              )}
            >
              {toAdmin ? <ShieldHalf className="size-4" /> : <LayoutGrid className="size-4" />}
              {!collapsed && <span>{toAdmin ? "Painel admin" : "Painel dos servidores"}</span>}
            </Link>
          </Tip>
        )}
        {onToggleCollapse && (
          <Tip show={collapsed} label="Expandir menu">
            <button
              type="button"
              onClick={onToggleCollapse}
              className={cn(
                "flex h-9 w-full items-center gap-3 rounded-xl text-sm text-muted-foreground/70 transition-colors hover:bg-primary/[0.06] hover:text-foreground",
                collapsed ? "justify-center" : "px-3"
              )}
            >
              {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
              {!collapsed && <span>Recolher menu</span>}
              {!collapsed && <kbd className="ml-auto rounded border border-border/50 px-1 font-sans text-[10px] text-muted-foreground/60">Ctrl B</kbd>}
            </button>
          </Tip>
        )}
      </div>
    </div>
  );
}
