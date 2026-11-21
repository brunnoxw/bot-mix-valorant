const ValorantPlayer = require("../models/ValorantPlayer");
const ValorantMatch = require("../models/ValorantMatch");
const { getConfig } = require("./config");
const { serializePlayer } = require("./players");
const { serializeMatch } = require("./matches");
const { agentIcon, mapListIcon, tierColor, tierIcon, tierName } = require("./assets");

const SORTS = {
	elo: { label: "ELO", sort: { elo: -1, vitorias: -1 }, minimo: false },
	vitorias: { label: "Vitórias", sort: { vitorias: -1, elo: -1 }, minimo: false },
	partidas: { label: "Partidas", sort: { partidas: -1, elo: -1 }, minimo: false },
	mvps: { label: "MVPs", sort: { mvps: -1, elo: -1 }, minimo: false },
	kd: { label: "K/D", expr: { $cond: [{ $gt: ["$deaths", 0] }, { $divide: ["$kills", "$deaths"] }, "$kills"] }, minimo: true },
	acs: { label: "ACS", expr: { $cond: [{ $gt: ["$rounds", 0] }, { $divide: ["$score", "$rounds"] }, 0] }, minimo: true },
	winrate: { label: "Winrate", expr: { $cond: [{ $gt: ["$partidas", 0] }, { $divide: ["$vitorias", "$partidas"] }, 0] }, minimo: true },
	hs: {
		label: "HS%",
		expr: {
			$let: {
				vars: { t: { $add: ["$headshots", "$bodyshots", "$legshots"] } },
				in: { $cond: [{ $gt: ["$$t", 0] }, { $divide: ["$headshots", "$$t"] }, 0] },
			},
		},
		minimo: true,
	},
	rank: { label: "Rank Riot", sort: { "riot.rank.tier": -1, "riot.rank.rr": -1 }, minimo: false, soVinculados: true },
};

async function leaderboard(guildId, { by = "elo", limit = 50, skip = 0, search = "" } = {}) {
	const cfg = await getConfig(guildId);
	const def = SORTS[by] ?? SORTS.elo;
	const match = { guildId };
	if (def.minimo) match.partidas = { $gte: Math.max(1, cfg.ranking.minimoPartidas) };
	else if (!def.soVinculados) match.partidas = { $gt: 0 };
	if (def.soVinculados) match["riot.puuid"] = { $type: "string" };
	if (search) {
		const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
		match.$or = [{ username: rx }, { "riot.nome": rx }, { userId: search }];
	}

	const pipeline = [{ $match: match }];
	if (def.expr) pipeline.push({ $addFields: { _v: def.expr } }, { $sort: { _v: -1, partidas: -1 } });
	else pipeline.push({ $sort: def.sort });
	pipeline.push({ $facet: { total: [{ $count: "n" }], rows: [{ $skip: skip }, { $limit: limit }] } });

	const [res] = await ValorantPlayer.aggregate(pipeline);
	return {
		by,
		label: def.label,
		minimoPartidas: def.minimo ? cfg.ranking.minimoPartidas : 0,
		total: res?.total?.[0]?.n ?? 0,
		rows: (res?.rows ?? []).map((p, i) => ({ posicao: skip + i + 1, ...serializePlayer(p) })),
	};
}

async function overview(guildId) {
	const cfg = await getConfig(guildId);
	const temporada = cfg.temporada.numero;
	const matchFilter = { guildId, temporada, status: "valida" };
	const since = new Date(Date.now() - 30 * 864e5);

	const [jogadores, vinculados, ativos, partidas, mapas, agentes, atividade, ranks, recentes, top, kd, acs, mvps] =
		await Promise.all([
			ValorantPlayer.countDocuments({ guildId }),
			ValorantPlayer.countDocuments({ guildId, "riot.puuid": { $type: "string" } }),
			ValorantPlayer.countDocuments({ guildId, partidas: { $gt: 0 } }),
			ValorantMatch.countDocuments(matchFilter),
			ValorantMatch.aggregate([
				{ $match: matchFilter },
				{ $group: { _id: "$mapa.nome", id: { $first: "$mapa.id" }, partidas: { $sum: 1 }, rounds: { $avg: "$rounds" } } },
				{ $sort: { partidas: -1 } },
			]),
			ValorantMatch.aggregate([
				{ $match: matchFilter },
				{ $unwind: "$jogadores" },
				{
					$group: {
						_id: "$jogadores.agente.nome",
						id: { $first: "$jogadores.agente.id" },
						escolhas: { $sum: 1 },
						vitorias: { $sum: { $cond: [{ $eq: ["$jogadores.time", "$vencedor"] }, 1, 0] } },
						acs: { $avg: "$jogadores.acs" },
					},
				},
				{ $sort: { escolhas: -1 } },
				{ $limit: 12 },
			]),
			ValorantMatch.aggregate([
				{ $match: { ...matchFilter, iniciadaEm: { $gte: since } } },
				{ $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$iniciadaEm", timezone: "America/Sao_Paulo" } }, partidas: { $sum: 1 } } },
				{ $sort: { _id: 1 } },
			]),
			ValorantPlayer.aggregate([
				{ $match: { guildId, "riot.puuid": { $type: "string" } } },
				{ $group: { _id: { $floor: { $divide: [{ $subtract: [{ $max: ["$riot.rank.tier", 2] }, 0] }, 3] } }, n: { $sum: 1 } } },
				{ $sort: { _id: 1 } },
			]),
			ValorantMatch.find(matchFilter).sort({ iniciadaEm: -1 }).limit(5).lean(),
			leaderboard(guildId, { by: "elo", limit: 5 }),
			leaderboard(guildId, { by: "kd", limit: 1 }),
			leaderboard(guildId, { by: "acs", limit: 1 }),
			leaderboard(guildId, { by: "mvps", limit: 1 }),
		]);

	const porDia = new Map(atividade.map((a) => [a._id, a.partidas]));
	const dias = Array.from({ length: 30 }, (_, i) => {
		const d = new Date(Date.now() - (29 - i) * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
		return { dia: d, partidas: porDia.get(d) ?? 0 };
	});

	const divisoes = ranks.map((r) => {
		const tier = r._id <= 0 ? 0 : r._id * 3;
		return { tier, nome: tier ? tierName(tier).replace(/ \d$/, "") : "Sem rank", cor: tierColor(tier), icone: tierIcon(tier || 0), jogadores: r.n };
	});

	return {
		temporada: cfg.temporada,
		totais: { jogadores, vinculados, ativos, partidas },
		destaques: {
			elo: top.rows[0] ?? null,
			kd: kd.rows[0] ?? null,
			acs: acs.rows[0] ?? null,
			mvps: mvps.rows[0]?.mvps ? mvps.rows[0] : null,
		},
		top: top.rows,
		mapas: mapas.map((m) => ({ nome: m._id, partidas: m.partidas, roundsMedio: Math.round(m.rounds ?? 0), icone: mapListIcon(m.id) })),
		agentes: agentes.map((a) => ({
			nome: a._id,
			escolhas: a.escolhas,
			winrate: a.escolhas ? Math.round((a.vitorias / a.escolhas) * 100) : 0,
			acs: Math.round(a.acs ?? 0),
			icone: agentIcon(a.id),
		})),
		atividade: dias,
		ranks: divisoes,
		recentes: recentes.map(serializeMatch),
		minimoPartidas: cfg.ranking.minimoPartidas,
	};
}

async function playerDetails(guildId, userId) {
	const cfg = await getConfig(guildId);
	const filter = { guildId, temporada: cfg.temporada.numero, status: "valida", "jogadores.userId": userId };
	const [partidas, agentes, posicao] = await Promise.all([
		ValorantMatch.find(filter).sort({ iniciadaEm: -1 }).limit(15).lean(),
		ValorantMatch.aggregate([
			{ $match: filter },
			{ $unwind: "$jogadores" },
			{ $match: { "jogadores.userId": userId } },
			{
				$group: {
					_id: "$jogadores.agente.nome",
					id: { $first: "$jogadores.agente.id" },
					partidas: { $sum: 1 },
					vitorias: { $sum: { $cond: [{ $eq: ["$jogadores.time", "$vencedor"] }, 1, 0] } },
					acs: { $avg: "$jogadores.acs" },
					kills: { $sum: "$jogadores.kills" },
					deaths: { $sum: "$jogadores.deaths" },
				},
			},
			{ $sort: { partidas: -1 } },
		]),
		ValorantPlayer.findOne({ guildId, userId }, { elo: 1 })
			.lean()
			.then((p) => (p ? ValorantPlayer.countDocuments({ guildId, partidas: { $gt: 0 }, elo: { $gt: p.elo } }).then((n) => n + 1) : null)),
	]);
	return {
		posicao,
		agentes: agentes.map((a) => ({
			nome: a._id,
			icone: agentIcon(a.id),
			partidas: a.partidas,
			winrate: Math.round((a.vitorias / a.partidas) * 100),
			acs: Math.round(a.acs ?? 0),
			kd: a.deaths ? +(a.kills / a.deaths).toFixed(2) : a.kills,
		})),
		partidas: partidas.map((m) => {
			const s = serializeMatch(m);
			const eu = s.jogadores.find((j) => j.userId === userId);
			return { ...s, eu, venceu: eu && s.vencedor ? eu.time === s.vencedor : null };
		}),
	};
}

module.exports = { leaderboard, overview, playerDetails, SORTS };
