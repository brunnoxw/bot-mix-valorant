export type SessionUser = { id: string; username: string; globalName: string | null; avatar: string | null };

export type GuildModule = { slug: string; nome: string; icone: string; cor: string; permissoes: string[] };

export type AccessibleGuild = {
  id: string;
  name: string;
  icon: string | null;
  memberCount: number;
  expiraEm: string | null;
  modulos: GuildModule[];
};

export type Me = {
  user: SessionUser;
  isOwner: boolean;
  groups: { id: string; name: string; color: string }[];
  guilds: AccessibleGuild[];
};

export type Branding = { nome: string; descricao: string; avatar: string | null; corEmbed: string; manutencao: boolean };

export type ChannelOption = { id: string; name: string; type: "text" | "voice" | "category"; parentId: string | null; position: number };
export type RoleOption = { id: string; name: string; color: string; position: number };
export type DiscordUserLite = { id: string; username: string | null; globalName: string | null; avatar: string | null };

export type GuildStatus = "pendente" | "ativo" | "expirado" | "suspenso";

export type ModuleManifest = {
  slug: string;
  nome: string;
  descricao: string;
  icone: string;
  cor: string;
  permissoes: { slug: string; label: string; descricao: string }[];
};

export type AdminGuild = {
  id: string;
  name: string;
  icon: string | null;
  memberCount: number;
  ownerId: string | null;
  presente: boolean;
  status: GuildStatus;
  entrouEm: string;
  autorizadoEm: string | null;
  autorizadoPor: string | null;
  expiraEm: string | null;
  diasRestantes: number | null;
  notas: string;
  modulos: Record<string, boolean>;
};

export type AdminOverview = {
  bot: {
    ready: boolean;
    tag: string | null;
    avatar: string | null;
    banner: string | null;
    ping: number | null;
    uptimeMs: number;
    servidores: number;
    membros: number;
    comandos: number;
  };
  servidores: Record<GuildStatus, number>;
  alertas: { id: string; name: string; icon: string | null; tipo: "pendente" | "expirado" | "expirando"; desde?: string; em?: string }[];
  grupos: number;
  database: { state: string; connected: boolean; tls: string; name: string | null };
  cache: { emojis: EmojiStats };
  henrik: HenrikStatus;
  process: { node: string; discordjs: string; uptimeMs: number; rssMb: number; heapMb: number };
};

export type HenrikStatus = {
  configurada: boolean;
  origem: "env" | "painel" | null;
  requisicoes: number;
  cacheHits: number;
  erros: number;
  ultimoStatus: number | null;
  ultimoErro: { at: number; status: number | null; code: number | null; message: string } | null;
  limite: number | null;
  restante: number | null;
  resetEm: number | null;
  pausadaAte: number | null;
  cacheItens: number;
};

export type BotSettings = {
  marca: { nome: string | null; descricao: string };
  corEmbed: string;
  presenca: { status: "online" | "idle" | "dnd" | "invisible"; tipo: "Playing" | "Watching" | "Listening" | "Competing" | "Custom"; texto: string };
  manutencao: { ativa: boolean; mensagem: string };
  servidores: { diasPadrao: number; sairPendentesHoras: number };
  integracoes: { henrik: { regiaoPadrao: string; chave: string | null; origem: "env" | "painel" | null; podeSalvar: boolean } };
  atualizadoEm: string;
  atualizadoPor: string | null;
};

export type AppEmoji = { id: string; name: string; animated: boolean; formato: string; url: string };
export type EmojiStats = { count: number; ready: boolean; builtAt: number | null };

export type AccessGroup = {
  id: string;
  name: string;
  description: string;
  color: string;
  permissions: string[];
  members: string[];
  guildIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type AuditEntry = {
  _id: string;
  userId: string;
  username: string | null;
  action: string;
  guildId: string | null;
  target: string | null;
  createdAt: string;
};

export type RiotRank = {
  tier: number;
  tierNome: string;
  rr: number;
  elo: number;
  ultimaMudanca: number;
  picoTier: number;
  picoTierNome: string | null;
  picoTemporada: string | null;
  atualizadoEm: string | null;
  icone: string;
  cor: string;
  picoIcone: string | null;
};

export type ValPlayer = {
  posicao?: number;
  userId: string;
  username: string | null;
  avatar: string | null;
  riot: {
    puuid: string;
    nome: string;
    tag: string | null;
    regiao: string;
    nivel: number;
    card: string | null;
    cardWide: string | null;
    vinculadoEm: string;
    rank: RiotRank;
  } | null;
  elo: number;
  eloPico: number;
  partidas: number;
  vitorias: number;
  derrotas: number;
  sequencia: number;
  kills: number;
  deaths: number;
  assists: number;
  mvps: number;
  kd: number;
  acs: number;
  adr: number;
  hs: number;
  winrate: number;
  ultimaPartida: string | null;
};

export type ValMatchPlayer = {
  puuid: string;
  nome: string;
  tag: string;
  userId: string | null;
  time: string;
  agente: { id: string | null; nome: string; icone: string | null };
  tier: number;
  tierIcone: string | null;
  score: number;
  acs: number;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  bodyshots: number;
  legshots: number;
  dano: number;
  mvp: boolean;
  eloAntes: number | null;
  eloDelta: number;
};

export type ValMatch = {
  id: string | null;
  matchId: string;
  status: "valida" | "anulada" | "preview";
  temporada: number;
  mapa: { id: string | null; nome: string; splash: string | null; icone: string | null };
  modo: string;
  regiao: string | null;
  servidor: string | null;
  iniciadaEm: string | null;
  duracaoMs: number | null;
  rounds: number;
  times: { id: string; venceu: boolean; rounds: number; eloMedio: number | null }[];
  vencedor: string | null;
  jogadores: ValMatchPlayer[];
  importadaPor: string;
  anuladaPor: string | null;
  criadaEm: string;
};

export type ValTemporada = { numero: number; nome: string; iniciadaEm: string };

export type ValOverview = {
  temporada: ValTemporada;
  totais: { jogadores: number; vinculados: number; ativos: number; partidas: number };
  destaques: { elo: ValPlayer | null; kd: ValPlayer | null; acs: ValPlayer | null; mvps: ValPlayer | null };
  top: ValPlayer[];
  mapas: { nome: string; partidas: number; roundsMedio: number; icone: string | null }[];
  agentes: { nome: string; escolhas: number; winrate: number; acs: number; icone: string | null }[];
  atividade: { dia: string; partidas: number }[];
  ranks: { tier: number; nome: string; cor: string; icone: string; jogadores: number }[];
  recentes: ValMatch[];
  minimoPartidas: number;
};

export type ValLeaderboard = { by: string; label: string; minimoPartidas: number; total: number; rows: ValPlayer[] };

export type ValConfig = {
  guildId: string;
  corEmbed: string;
  regiao: string;
  canais: { fila: string | null; resultados: string | null; partidas?: string | null; logs: string | null; categoriaPartidas: string | null; lobbyVoz: string | null };
  cargos: { jogador: string | null; staff: string | null; ping: string | null };
  mix: {
    jogadoresPorTime: number;
    modoSelecao: "capitaes" | "aleatorio" | "balanceado";
    modoMapa: "votacao" | "aleatorio" | "capitaes";
    mapas: string[];
    tempoAceitarSeg: number;
    criarCanaisVoz: boolean;
    moverJogadores: boolean;
    pesoRank: number;
    quemInicia: "jogadores" | "staff";
  };
  pontosPersonalizados: boolean;
  rankingPublico?: boolean;
  elo: ValElo;
  ranking: ValRankingRegras;
  temporada: ValTemporada;
};

export type ValElo = {
  inicial: number;
  k: number;
  pesoAcs: boolean;
  acsMin: number;
  acsMax: number;
  bonusMvp: number;
  bonusSequencia: number;
  sequenciaMinima: number;
  pesoPlacar: boolean;
  minimoVinculados: number;
};
export type ValRankingRegras = { minimoPartidas: number };
export type ValPadrao = { elo: ValElo; ranking: ValRankingRegras; cardPadrao?: { uuid: string; nome: string }; updatedAt?: string; atualizadoPor?: string | null };
export type ValCardOpcao = { uuid: string; nome: string; wide: string; large: string };

export type ValConfigResponse = {
  config: ValConfig;
  meta: { channels: ChannelOption[]; roles: RoleOption[]; maps: string[]; regioes: string[]; padrao: ValPadrao };
};

export type V2 = { type: number; [k: string]: any };

export type MsgDef = {
  nome: string;
  descricao: string;
  imagem: string | null;
  acoes: Record<string, string>;
  selects: Record<string, string>;
  placeholders: { chave: string; descricao: string; exemplo: string }[];
  padrao: V2[];
};

export type RespostaDef = {
  grupo: string;
  label: string;
  descricao: string | null;
  padrao: string | V2[];
  imagem: "entrada" | "perfil" | "ranking" | "riot" | null;
  soTexto: boolean;
  placeholders: { chave: string; descricao: string; exemplo: string }[];
};
export type RespostaValor = string | { tipo: "v2"; componentes: V2[] };

export type MsgCatalog = {
  mensagens: Record<string, MsgDef>;
  respostas: Record<string, RespostaDef>;
  personalizadas: Record<string, V2[]>;
  textosPersonalizados: Record<string, RespostaValor>;
  emojis: { name: string; id: string; animated: boolean; formato: string; url: string; enviado: boolean; grupo: string; label: string | null }[];
  emojisPadrao: Record<string, string>;
  cor: string;
};

export type MixPlayer = Pick<ValPlayer, "userId" | "username" | "avatar" | "elo" | "riot">;
export type LiveMix = {
  filas: { channelId: string; channelName: string | null; publicada: boolean; tamanho: number; red: MixPlayer[]; blue: MixPlayer[] }[];
  mixes: {
    id: string;
    numero: number;
    status: "lados" | "mapa" | "jogando" | "resultado";
    mapa: string | null;
    ladoRed: string | null;
    tamanho: number;
    iniciadoEm: string;
    red: MixPlayer[];
    blue: MixPlayer[];
  }[];
};
