const { createLogger } = require("./logger");

const log = createLogger("CACHE");

const emojiCache = new Map();
let emojiCacheReady = false;
let emojiCacheBuiltAt = null;
let botClient = null;

const EMOJIS_PADRAO = {
	erro: "❌",
	certo: "✅",
	sucesso: "✅",
	alerta: "⚠️",
	info: "ℹ️",
	carregando: "⏳",
	config: "⚙️",
	users: "👥",
	trofeu: "🏆",
	star: "⭐",
	relogio: "⏰",
	rank_1: "🥇",
	rank_2: "🥈",
	rank_3: "🥉",
	coroa: "👑",
	mapa: "🗺️",
	espada: "⚔️",
	vitoria: "🏆",
	derrota: "💀",
	time_a: "🅰️",
	time_b: "🅱️",
	mix: "🎮",
	capitao: "👑",
	ataque: "⚔️",
	defesa: "🛡️",
	vs: "🆚",
	pontos: "💠",
	add: "➕",
	rem: "➖",
	lock: "🔒",
	unlock: "🔓",
	voz: "🔊",
	link: "🔗",
	conta: "🪪",
	perfil: "📊",
	ajuda: "❓",
	balancear: "⚖️",
	limpar: "🧹",
	trocar: "🔄",
	sair: "🚪",
	iniciar: "▶️",
	sortear: "🎲",
	cancelar: "✖️",
	finalizar: "🏁",
	voltar: "↩️",
	buscar: "🔎",
	teste: "🧪",
	voto: "🗳️",
};

const EMOJIS_INFO = {
	sucesso: ["Status", "Sucesso / deu certo"],
	certo: ["Status", "Certo (igual ao sucesso)"],
	erro: ["Status", "Erro / cancelado"],
	alerta: ["Status", "Alerta / atenção"],
	info: ["Status", "Informação"],
	carregando: ["Status", "Carregando / aguarde"],
	buscar: ["Status", "Procurando"],
	teste: ["Status", "Modo teste"],
	lock: ["Status", "Bloqueado / só staff"],
	unlock: ["Status", "Liberado"],
	mix: ["Mix", "Mix (mira)"],
	time_a: ["Mix", "Time A"],
	time_b: ["Mix", "Time B"],
	vs: ["Mix", "Versus"],
	capitao: ["Mix", "Capitão"],
	espada: ["Mix", "Partida começou"],
	ataque: ["Mix", "Ataque"],
	defesa: ["Mix", "Defesa"],
	mapa: ["Mix", "Mapa"],
	voto: ["Mix", "Voto no mapa"],
	finalizar: ["Mix", "Finalizar partida"],
	users: ["Mix", "Jogadores"],
	voz: ["Mix", "Call de voz"],
	trofeu: ["Ranking", "Troféu / ranking"],
	coroa: ["Ranking", "Coroa (dourada)"],
	rank_1: ["Ranking", "1º lugar"],
	rank_2: ["Ranking", "2º lugar"],
	rank_3: ["Ranking", "3º lugar"],
	star: ["Ranking", "Destaque / MVP"],
	vitoria: ["Ranking", "Vitória / ganhou pontos"],
	derrota: ["Ranking", "Derrota / perdeu pontos"],
	pontos: ["Ranking", "Pontos"],
	perfil: ["Ranking", "Perfil / estatísticas"],
	conta: ["Ranking", "Conta Riot"],
	add: ["Ações", "Participar / adicionar"],
	rem: ["Ações", "Remover"],
	trocar: ["Ações", "Trocar / atualizar"],
	sair: ["Ações", "Sair"],
	iniciar: ["Ações", "Iniciar"],
	sortear: ["Ações", "Sortear"],
	cancelar: ["Ações", "Cancelar"],
	voltar: ["Ações", "Voltar"],
	balancear: ["Ações", "Balancear times"],
	limpar: ["Ações", "Limpar fila"],
	config: ["Ações", "Configurar"],
	ajuda: ["Ações", "Ajuda"],
	relogio: ["Ações", "Tempo / encerrar"],
	link: ["Ações", "Link"],
};

const formatEmoji = (e) => (e.animated ? `<a:${e.name}:${e.id}>` : `<:${e.name}:${e.id}>`);
const emojiUrl = (e, size = 64) =>
	`https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "png"}?size=${size}`;

function setClient(client) {
	botClient = client;
}

async function buildEmojiCache() {
	if (!botClient?.application) {
		log.warn("Client indisponível, cache de emojis não montado.");
		return emojiCache;
	}
	const emojis = await botClient.application.emojis.fetch();
	emojiCache.clear();
	for (const e of emojis.values()) {
		emojiCache.set(e.name, {
			id: e.id,
			name: e.name,
			animated: !!e.animated,
			formato: formatEmoji(e),
		});
	}
	emojiCacheReady = true;
	emojiCacheBuiltAt = Date.now();
	log.ok(`Cache de ${emojiCache.size} emojis montado.`);
	return emojiCache;
}

function getEmoji(nome, fallback) {
	const hit = emojiCacheReady && emojiCache.get(nome);
	if (hit) return hit.formato;
	return EMOJIS_PADRAO[nome] ?? fallback ?? "❓";
}

function getEmojiData(nome) {
	const hit = emojiCacheReady && emojiCache.get(nome);
	if (hit) return { id: hit.id, name: hit.name, animated: hit.animated };
	const unicode = EMOJIS_PADRAO[nome];
	return unicode ? { name: unicode } : undefined;
}

function listEmojis() {
	return [...emojiCache.values()]
		.map((e) => ({ ...e, url: emojiUrl(e, 96) }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

function getCacheStats() {
	return {
		emojis: { count: emojiCache.size, ready: emojiCacheReady, builtAt: emojiCacheBuiltAt },
	};
}

module.exports = {
	EMOJIS_PADRAO,
	EMOJIS_INFO,
	setClient,
	buildEmojiCache,
	getEmoji,
	getEmojiData,
	listEmojis,
	formatEmoji,
	emojiUrl,
	getCacheStats,
};
