import {
  Activity,
  Crown,
  CalendarRange,
  Crosshair,
  History,
  House,
  ImageIcon,
  KeyRound,
  LayoutDashboard,
  type LucideIcon,
  MessageSquareText,
  Radio,
  Puzzle,
  Server,
  Settings,
  Settings2,
  ShieldCheck,
  Smile,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import type { AccessibleGuild } from "@/lib/types";

export type NavItem = { title: string; href: string; icon: LucideIcon; exact?: boolean; badge?: number | string };
export type NavGroup = { label: string; color?: string; items: NavItem[] };

export const MODULE_ICONS: Record<string, LucideIcon> = { crosshair: Crosshair, puzzle: Puzzle };
export const moduleIcon = (name: string) => MODULE_ICONS[name] ?? Puzzle;

const MODULE_NAV: Record<string, (base: string, perms: string[]) => NavItem[]> = {
  valorant: (base, perms) => [
    { title: "Visão geral", href: base, icon: LayoutDashboard, exact: true },
    { title: "Mix ao vivo", href: `${base}/mix`, icon: Radio },
    { title: "Ranking", href: `${base}/ranking`, icon: Trophy },
    { title: "Jogadores", href: `${base}/jogadores`, icon: Users },
    { title: "Partidas", href: `${base}/partidas`, icon: Swords },
    { title: "Temporadas", href: `${base}/temporadas`, icon: CalendarRange },
    { title: "Mensagens", href: `${base}/mensagens`, icon: MessageSquareText },
    { title: "Visual", href: `${base}/visual`, icon: ImageIcon },
    ...(perms.includes("config") ? [{ title: "Configurações", href: `${base}/config`, icon: Settings2 }] : []),
  ],
};

export function guildNav(guild: AccessibleGuild): NavGroup[] {
  const groups: NavGroup[] = [
    { label: "Servidor", items: [{ title: "Início", href: `/dashboard/${guild.id}`, icon: House, exact: true }] },
  ];
  for (const m of guild.modulos) {
    const build = MODULE_NAV[m.slug];
    if (build) groups.push({ label: m.nome, color: m.cor, items: build(`/dashboard/${guild.id}/${m.slug}`, m.permissoes) });
  }
  return groups;
}

export function adminNav({ pendentes = 0 }: { pendentes?: number } = {}): NavGroup[] {
  return [
    { label: "Geral", items: [{ title: "Visão geral", href: "/admin", icon: Activity, exact: true }] },
    {
      label: "Bot",
      items: [
        { title: "Servidores", href: "/admin/servidores", icon: Server, badge: pendentes || undefined },
        { title: "Acessos", href: "/admin/acessos", icon: ShieldCheck },
        { title: "Emojis", href: "/admin/emojis", icon: Smile },
        { title: "VIPs", href: "/admin/vips", icon: Crown },
      ],
    },
    {
      label: "Sistemas",
      items: [{ title: "Valorant · padrões", href: "/admin/valorant", icon: Crosshair }],
    },
    {
      label: "Sistema",
      items: [
        { title: "Configurações", href: "/admin/configuracoes", icon: Settings },
        { title: "Integrações", href: "/admin/integracoes", icon: KeyRound },
        { title: "Auditoria", href: "/admin/auditoria", icon: History },
      ],
    },
  ];
}

export const isActive = (pathname: string, item: NavItem) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
