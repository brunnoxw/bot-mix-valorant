const ValorantPlayer = require("../models/ValorantPlayer");
const henrik = require("./henrik");
const { getConfig } = require("./config");
const { tierName, tierIcon, tierColor, cardImage } = require("./assets");
const { createLogger } = require("../../../utils/logger");

const log = createLogger("VALORANT");

class PlayerError extends Error {
	constructor(message, status = 400) {
		super(message);
		this.status = status;
	}
}

const ZERO_STATS = {
	partidas: 0,
	vitorias: 0,
	derrotas: 0,
	sequencia: 0,
	kills: 0,
	deaths: 0,
	assists: 0,
	score: 0,
	rounds: 0,
	headshots: 0,
	bodyshots: 0,
	legshots: 0,
	dano: 0,
	mvps: 0,
	ultimaPartida: null,
};

function normalizeMmr(mmr) {
	const cur = mmr?.current ?? {};
	const peak = mmr?.peak ?? {};
	const tier = cur.tier?.id ?? 0;
	return {
		tier,
		tierNome: tierName(tier),
		rr: cur.rr ?? 0,
		elo: cur.elo ?? 0,
		ultimaMudanca: cur.last_change ?? 0,
		picoTier: peak.tier?.id ?? 0,
		picoTierNome: peak.tier?.id ? tierName(peak.tier.id) : null,
		picoTemporada: peak.season?.short ?? null,
		atualizadoEm: new Date(),
	};
}

function serializePlayer(p) {
	if (!p) return null;
	const shots = (p.headshots ?? 0) + (p.bodyshots ?? 0) + (p.legshots ?? 0);
	const tier = p.riot?.rank?.tier ?? 0;
	return {
		userId: p.userId,
		username: p.username,
		avatar: p.avatar,
		riot: p.riot
			? {
					puuid: p.riot.puuid,
					nome: p.riot.nome,
					tag: p.riot.tag,
					regiao: p.riot.regiao,
					nivel: p.riot.nivel,
					card: cardImage(p.riot.cardId),
					cardWide: cardImage(p.riot.cardId, "wide"),
					vinculadoEm: p.riot.vinculadoEm,
					rank: {
						...p.riot.rank,
						icone: tierIcon(tier),
						cor: tierColor(tier),
						picoIcone: p.riot.rank?.picoTier ? tierIcon(p.riot.rank.picoTier) : null,
					},
				}
			: null,
		elo: p.elo,
		eloPico: p.eloPico,
		partidas: p.partidas,
		vitorias: p.vitorias,
		derrotas: p.derrotas,
		sequencia: p.sequencia,
		kills: p.kills,
		deaths: p.deaths,
		assists: p.assists,
		mvps: p.mvps,
		kd: p.deaths ? +(p.kills / p.deaths).toFixed(2) : p.kills,
		acs: p.rounds ? Math.round(p.score / p.rounds) : 0,
		adr: p.rounds ? Math.round(p.dano / p.rounds) : 0,
		hs: shots ? Math.round((p.headshots / shots) * 100) : 0,
		winrate: p.partidas ? Math.round((p.vitorias / p.partidas) * 100) : 0,
		ultimaPartida: p.ultimaPartida,
	};
}

async function ensurePlayer(guildId, userId, perfil = {}) {
	const cfg = await getConfig(guildId);
	return ValorantPlayer.findOneAndUpdate(
		{ guildId, userId },
		{
			$set: { ...(perfil.username ? { username: perfil.username } : {}), ...(perfil.avatar ? { avatar: perfil.avatar } : {}) },
			$setOnInsert: { guildId, userId, elo: cfg.elo.inicial, eloPico: cfg.elo.inicial },
		},
		{ upsert: true, returnDocument: "after", lean: true }
	);
}

async function linkPlayer({ guildId, userId, riotId, perfil }) {
	const parsed = henrik.parseRiotId(riotId);
	if (!parsed) throw new PlayerError("Use o formato Nome#TAG (ex.: Jogador#BR1).");

	const acc = await henrik.getAccount(parsed.name, parsed.tag);
	if (!acc?.puuid) throw new PlayerError("Conta Riot não encontrada.", 404);

	const dono = await ValorantPlayer.findOne({ guildId, "riot.puuid": acc.puuid }, { userId: 1 }).lean();
	if (dono && dono.userId !== userId) {
		throw new PlayerError(`Essa conta já está vinculada a outro membro (<@${dono.userId}>).`, 409);
	}

	const cfg = await getConfig(guildId);
	const { regiao, conferida } = await henrik.regiaoReal(acc.region, acc.puuid, { padrao: cfg.regiao });
	let rank = normalizeMmr(null);
	try {
		rank = normalizeMmr(await henrik.getMmr(regiao, acc.puuid));
	} catch {
	}

	await ensurePlayer(guildId, userId, perfil);
	const riot = {
		puuid: acc.puuid,
		nome: acc.name,
		tag: acc.tag,
		regiao,
		regiaoConferida: conferida,
		nivel: acc.account_level ?? 0,
		cardId: typeof acc.card === "string" ? acc.card : (acc.card?.id ?? null),
		tituloId: acc.title ?? null,
		vinculadoEm: new Date(),
		rank,
	};
	const doc = await ValorantPlayer.findOneAndUpdate({ guildId, userId }, { $set: { riot } }, { returnDocument: "after", lean: true });
	return serializePlayer(doc);
}

async function unlinkPlayer(guildId, userId) {
	const r = await ValorantPlayer.updateOne({ guildId, userId }, { $set: { riot: null } });
	if (!r.matchedCount) throw new PlayerError("Jogador não encontrado.", 404);
}

async function syncPlayer(guildId, userId) {
	const p = await ValorantPlayer.findOne({ guildId, userId }).lean();
	if (!p?.riot?.puuid) throw new PlayerError("Esse jogador não tem conta Riot vinculada.", 404);
	const $set = { "riot.rank": normalizeMmr(await henrik.getMmr(p.riot.regiao, p.riot.puuid)) };
	try {
		const acc = await henrik.getAccountByPuuid(p.riot.puuid);
		if (acc?.name) Object.assign($set, { "riot.nome": acc.name, "riot.tag": acc.tag, "riot.nivel": acc.account_level ?? p.riot.nivel });
		if (acc?.card) $set["riot.cardId"] = typeof acc.card === "string" ? acc.card : acc.card.id;
	} catch {
	}
	if (p.riot.regiao === "na" && !p.riot.regiaoConferida) {
		const cfg = await getConfig(guildId);
		const { regiao, conferida } = await henrik.regiaoReal("na", p.riot.puuid, { padrao: cfg.regiao });
		Object.assign($set, { "riot.regiao": regiao, "riot.regiaoConferida": conferida });
	}
	const doc = await ValorantPlayer.findOneAndUpdate({ guildId, userId }, { $set }, { returnDocument: "after", lean: true });
	return serializePlayer(doc);
}

let corrigindo = false;
async function corrigirRegioes({ intervaloMs = 4000, max = 200 } = {}) {
	if (corrigindo) return { corrigidas: 0 };
	if (!(await henrik.getStatus()).configurada) return { corrigidas: 0 };
	corrigindo = true;
	let corrigidas = 0;
	try {
		const pendentes = await ValorantPlayer.aggregate([
			{ $match: { "riot.regiao": "na", "riot.regiaoConferida": { $ne: true } } },
			{ $group: { _id: "$riot.puuid", guildId: { $first: "$guildId" } } },
			{ $limit: max },
		]);
		for (const [i, p] of pendentes.entries()) {
			if (i) await new Promise((r) => setTimeout(r, intervaloMs));
			const cfg = await getConfig(p.guildId);
			const { regiao, conferida } = await henrik.regiaoReal("na", p._id, { padrao: cfg.regiao });
			if (!conferida) continue;
			await ValorantPlayer.updateMany({ "riot.puuid": p._id }, { $set: { "riot.regiao": regiao, "riot.regiaoConferida": true } });
			if (regiao !== "na") corrigidas++;
		}
		if (corrigidas) log.ok(`Região corrigida em ${corrigidas} conta(s) Riot (estavam como NA).`);
	} catch (e) {
		log.warn("Correção de regiões falhou:", e.message);
	} finally {
		corrigindo = false;
	}
	return { corrigidas };
}

async function resetPlayer(guildId, userId) {
	const cfg = await getConfig(guildId);
	const doc = await ValorantPlayer.findOneAndUpdate(
		{ guildId, userId },
		{ $set: { ...ZERO_STATS, elo: cfg.elo.inicial, eloPico: cfg.elo.inicial } },
		{ returnDocument: "after", lean: true }
	);
	if (!doc) throw new PlayerError("Jogador não encontrado.", 404);
	return serializePlayer(doc);
}

async function adjustPlayer(guildId, userId, { elo, vitorias, derrotas }) {
	const p = await ValorantPlayer.findOne({ guildId, userId }).lean();
	if (!p) throw new PlayerError("Jogador não encontrado.", 404);
	const $set = {};
	if (elo != null) {
		$set.elo = elo;
		$set.eloPico = Math.max(p.eloPico ?? 0, elo);
	}
	if (vitorias != null) $set.vitorias = vitorias;
	if (derrotas != null) $set.derrotas = derrotas;
	if (vitorias != null || derrotas != null) $set.partidas = (vitorias ?? p.vitorias) + (derrotas ?? p.derrotas);
	const doc = await ValorantPlayer.findOneAndUpdate({ guildId, userId }, { $set }, { returnDocument: "after", lean: true });
	return serializePlayer(doc);
}

module.exports = {
	corrigirRegioes,
	PlayerError,
	ZERO_STATS,
	normalizeMmr,
	serializePlayer,
	ensurePlayer,
	linkPlayer,
	unlinkPlayer,
	syncPlayer,
	resetPlayer,
	adjustPlayer,
};
