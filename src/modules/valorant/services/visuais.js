const ValorantPlayer = require("../models/ValorantPlayer");
const { renderPerfil, renderRanking } = require("../canvas/cards");
const { getConfig } = require("./config");
const players = require("./players");
const stats = require("./stats");
const perfil = require("./perfil");

async function perfilPng({ guildId, userId, fallback = {}, estilo }) {
	const cfg = await getConfig(guildId);
	const [doc, det, pref] = await Promise.all([ValorantPlayer.findOne({ guildId, userId }).lean(), stats.playerDetails(guildId, userId), perfil.getPerfil(userId)]);
	if (!doc) return null;
	const p = players.serializePlayer(doc);
	return renderPerfil({
		p,
		avatarUrl: doc.avatar ?? fallback.avatar,
		displayName: doc.username ?? fallback.username ?? "Jogador",
		accent: cfg.corEmbed,
		posicao: doc.partidas ? det.posicao : null,
		temporada: cfg.temporada.nome,
		agentes: det.agentes,
		estilo: estilo ?? pref.estilo,
		card: perfil.cardDoJogador(pref, p.riot?.cardId),
		visual: cfg.visual?.perfil,
	});
}

async function rankingPng({ guildId, guildName, by = "elo" }) {
	const [cfg, lb] = await Promise.all([getConfig(guildId), stats.leaderboard(guildId, { by, limit: 10 })]);
	const prefs = await perfil.getPerfis(lb.rows.map((r) => r.userId));
	const cards = new Map();
	const banners = new Map();
	for (const r of lb.rows) {
		const c = perfil.cardDoJogador(prefs.get(r.userId), r.riot?.cardId);
		if (c) {
			cards.set(r.userId, c.large);
			banners.set(r.userId, c.wide);
		}
	}
	return renderRanking({
		rows: lb.rows,
		titulo: `Ranking por ${lb.label}`,
		subtitulo: `${guildName} · ${cfg.temporada.nome}${lb.minimoPartidas ? ` · mín. ${lb.minimoPartidas} partidas` : ""}`,
		accent: cfg.corEmbed,
		metric: lb.by,
		metricLabel: lb.label,
		cards,
		banners,
		estilo: cfg.visual?.ranking,
	});
}

module.exports = { perfilPng, rankingPng };
