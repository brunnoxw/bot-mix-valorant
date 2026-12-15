const ValorantPlayer = require("../models/ValorantPlayer");
const ValorantMatch = require("../models/ValorantMatch");
const ValorantSeason = require("../models/ValorantSeason");
const { getConfig, updateConfig } = require("./config");
const { ZERO_STATS } = require("./players");

async function endSeason(guildId, { proximoNome, suavizacao = 0 }, userId) {
	const cfg = await getConfig(guildId);
	const atual = cfg.temporada;

	const jogadores = await ValorantPlayer.find({ guildId, partidas: { $gt: 0 } }).sort({ elo: -1, vitorias: -1 }).lean();
	const partidas = await ValorantMatch.countDocuments({ guildId, temporada: atual.numero, status: "valida" });

	const snapshot = await ValorantSeason.create({
		guildId,
		numero: atual.numero,
		nome: atual.nome,
		iniciadaEm: atual.iniciadaEm,
		encerradaPor: userId,
		partidas,
		classificacao: jogadores.map((p, i) => ({
			posicao: i + 1,
			userId: p.userId,
			username: p.username,
			riot: p.riot ? `${p.riot.nome}#${p.riot.tag}` : null,
			elo: p.elo,
			partidas: p.partidas,
			vitorias: p.vitorias,
			kd: p.deaths ? +(p.kills / p.deaths).toFixed(2) : p.kills,
			acs: p.rounds ? Math.round(p.score / p.rounds) : 0,
		})),
	});

	const inicial = cfg.elo.inicial;
	const s = Math.min(1, Math.max(0, Number(suavizacao) || 0));
	const novoElo = { $round: [{ $add: [inicial, { $multiply: [{ $subtract: ["$elo", inicial] }, s] }] }, 0] };
	try {
		await ValorantPlayer.updateMany(
			{ guildId },
			[{ $set: { ...ZERO_STATS, elo: { $max: [0, novoElo] } } }, { $set: { eloPico: "$elo" } }],
			{ updatePipeline: true }
		);
	} catch (e) {
		await ValorantSeason.deleteOne({ _id: snapshot._id }).catch(() => {});
		throw e;
	}

	const numero = atual.numero + 1;
	await updateConfig(guildId, {
		temporada: { numero, nome: proximoNome?.trim() || `Temporada ${numero}`, iniciadaEm: new Date() },
	});
	return { encerrada: atual.numero, jogadores: jogadores.length, partidas, nova: numero };
}

async function listSeasons(guildId) {
	return ValorantSeason.find({ guildId }, { classificacao: { $slice: 10 } }).sort({ numero: -1 }).lean();
}

async function getSeason(guildId, numero) {
	return ValorantSeason.findOne({ guildId, numero }).lean();
}

module.exports = { endSeason, listSeasons, getSeason };
