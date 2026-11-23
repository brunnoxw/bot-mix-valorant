const ValorantPlayer = require("../models/ValorantPlayer");
const { renderPerfil, renderRanking } = require("../canvas/cards");
const { getConfig } = require("./config");
const players = require("./players");
const stats = require("./stats");
const perfil = require("./perfil");
const riot = require("./riot");
const { renderHistoricoRiot } = require("../canvas/riot");

const riotCache = new Map();

async function riotPng({ guildId, userId, fallback = {} }) {
	const pref = await perfil.getPerfil(userId);
	const chave = `${guildId}:${userId}:${pref.esconderTag ? "hidden" : "shown"}`;
	const hit = riotCache.get(chave);
	if (hit && hit.exp > Date.now()) return hit.png;
	const [cfg, doc] = await Promise.all([getConfig(guildId), ValorantPlayer.findOne({ guildId, userId }).lean()]);
	if (!doc?.riot?.puuid) throw new riot.RiotError("Esse jogador não tem conta Riot vinculada. Ele pode vincular com /valorant vincular.");
	const historico = await riot.historico(doc.riot);
	if (pref.esconderTag) historico.conta.tag = null;
	const card = perfil.cardDoJogador(pref, doc.riot.cardId);
	const png = await renderHistoricoRiot({ historico, nomeDiscord: doc.username ?? fallback.username ?? "Jogador", avatar: doc.avatar ?? fallback.avatar ?? null, banner: card?.wide ?? card?.large ?? null, accent: cfg.corEmbed });
	if (riotCache.size > 200) riotCache.delete(riotCache.keys().next().value);
	riotCache.set(chave, { png, exp: Date.now() + 3 * 60_000 });
	return png;
}

async function perfilPng({ guildId, userId, fallback = {}, estilo }) {
	const cfg = await getConfig(guildId);
	const [doc, det, pref] = await Promise.all([ValorantPlayer.findOne({ guildId, userId }).lean(), stats.playerDetails(guildId, userId), perfil.getPerfil(userId)]);
	if (!doc) return null;
	const p = players.serializePlayer(doc);
	if (pref.esconderTag && p.riot) p.riot.tag = null;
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
	for (const row of lb.rows) if (prefs.get(row.userId)?.esconderTag && row.riot) row.riot.tag = null;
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

module.exports = { perfilPng, rankingPng, riotPng };
