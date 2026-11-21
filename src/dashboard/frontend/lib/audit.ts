export const AUDIT_LABELS: Record<string, string> = {
  "auth.login": "Entrou no painel",
  "auth.logout": "Saiu do painel",
  "guild.autorizar": "Autorizou um servidor",
  "guild.renovar": "Renovou um servidor",
  "guild.suspender": "Suspendeu um servidor",
  "guild.reativar": "Reativou um servidor",
  "guild.update": "Editou um servidor",
  "guild.leave": "Tirou o bot de um servidor",
  "settings.update": "Editou as configurações do bot",
  "henrik.key.set": "Salvou a chave da HenrikDev",
  "henrik.key.remove": "Removeu a chave da HenrikDev",
  "emoji.create": "Adicionou um emoji",
  "emoji.delete": "Removeu um emoji",
  "access_group.create": "Criou um grupo de acesso",
  "access_group.update": "Editou um grupo de acesso",
  "access_group.delete": "Removeu um grupo de acesso",
  "valorant.player.link": "Vinculou uma conta Riot",
  "valorant.player.unlink": "Desvinculou uma conta Riot",
  "valorant.player.adjust": "Ajustou um jogador",
  "valorant.player.reset": "Resetou um jogador",
  "valorant.match.import": "Importou uma partida",
  "valorant.match.void": "Anulou uma partida",
  "valorant.season.end": "Encerrou a temporada",
  "valorant.config.update": "Editou a config do Valorant",
  "valorant.padrao.update": "Editou o padrão global de pontos",
  "vip.conceder": "Deu VIP",
  "vip.remover": "Removeu VIP",
};

export const auditLabel = (action: string) => AUDIT_LABELS[action] ?? action;

export function timeAgo(date: string | number) {
  const diff = (Date.now() - new Date(date).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
  if (Math.abs(diff) < 60) return rtf.format(-Math.round(diff), "second");
  if (Math.abs(diff) < 3600) return rtf.format(-Math.round(diff / 60), "minute");
  if (Math.abs(diff) < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
  return rtf.format(-Math.round(diff / 86400), "day");
}

export const fmtDate = (d: string | null | undefined, withTime = false) =>
  d
    ? new Date(d).toLocaleString("pt-BR", withTime ? { dateStyle: "short", timeStyle: "short" } : { dateStyle: "medium" })
    : "—";
