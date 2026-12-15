const { Router } = require("express");
const Guild = require("../../database/models/Guild");
const { effectiveStatus, toPlain } = require("../../services/guilds");
const { permsFor } = require("../../dashboard/services/access");
const { requireAuth } = require("../../dashboard/middlewares/auth");
const { limiters } = require("../../dashboard/middlewares/security");
const ValorantPlayer = require("./models/ValorantPlayer");
const ValorantSeason = require("./models/ValorantSeason");
const { getConfig } = require("./services/config");
const stats = require("./services/stats");
const { serializePlayer } = require("./services/players");
const { tierIcon, tierName, tierColor } = require("./services/assets");
const perfil = require("./services/perfil");

const router = Router();
const SNOWFLAKE = /^\d{17,20}$/;

async function servidoresAtivos(client) {
	const recs = (await Guild.find({ presente: true }).lean()).map(toPlain);
	return recs.filter((r) => r.modulos?.valorant && effectiveStatus(r) === "ativo" && client.guilds.cache.has(r.guildId));
}

const ehStaff = (req, guildId) => !!req.user && (req.access?.isOwner || permsFor(req.access, guildId).size > 0);

async function podeVer(req, guildId, cfg) {
	if (cfg.rankingPublico) return true;
	if (!req.user) return false;
	if (ehStaff(req, guildId)) return true;
	return !!(await ValorantPlayer.exists({ guildId, userId: req.user.id }));
}

const infoServidor = (g) => ({ id: g.id, nome: g.name, icone: g.iconURL({ size: 128, extension: "png" }), membros: g.memberCount });

function linha(p) {
	const rank = p.riot?.rank;
	return {
		posicao: p.posicao,
		userId: p.userId,
		nome: p.username ?? "Jogador",
		avatar: p.avatar ?? null,
		riot: p.riot ? `${p.riot.nome}${p.riot.tag ? `#${p.riot.tag}` : ""}` : null,
		rank: rank ? { tier: rank.tier, nome: rank.tierNome, icone: rank.icone, cor: rank.cor } : null,
		elo: p.elo,
		partidas: p.partidas,
		vitorias: p.vitorias,
		derrotas: p.derrotas,
		winrate: p.winrate,
		kd: p.kd,
		acs: p.acs,
		hs: p.hs,
		mvps: p.mvps,
	};
}

router.get("/servidores", async (req, res) => {
	const client = req.app.locals.client;
	const meus = req.user ? new Set((await ValorantPlayer.find({ userId: req.user.id }, { guildId: 1 }).lean()).map((d) => d.guildId)) : new Set();
	const out = [];
	for (const rec of await servidoresAtivos(client)) {
		const cfg = await getConfig(rec.guildId);
		const jogo = meus.has(rec.guildId);
		if (!(cfg.rankingPublico || jogo || ehStaff(req, rec.guildId))) continue;
		const g = client.guilds.cache.get(rec.guildId);
		out.push({ ...infoServidor(g), publico: !!cfg.rankingPublico, jogo, temporada: { numero: cfg.temporada.numero, nome: cfg.temporada.nome }, cor: cfg.corEmbed });
	}
	out.sort((a, b) => Number(b.jogo) - Number(a.jogo) || a.nome.localeCompare(b.nome));
	res.json({ servidores: out, logado: !!req.user });
});

router.get("/servidores/:guildId/ranking", async (req, res) => {
	const { guildId } = req.params;
	if (!SNOWFLAKE.test(guildId)) return res.status(400).json({ error: "id_invalido" });
	const client = req.app.locals.client;
	if (!(await servidoresAtivos(client)).some((r) => r.guildId === guildId)) return res.status(404).json({ error: "nao_encontrado", message: "Servidor não encontrado." });
	const cfg = await getConfig(guildId);
	if (!(await podeVer(req, guildId, cfg))) {
		return res.status(req.user ? 403 : 401).json({ error: "privado", message: req.user ? "O ranking deste servidor é privado: só para quem joga mix lá." : "Ranking privado. Entre com o Discord para ver." });
	}
	const g = client.guilds.cache.get(guildId);
	const passadas = await ValorantSeason.find({ guildId }, { classificacao: 0 }).sort({ numero: -1 }).lean();
	const temporadas = [
		{ numero: cfg.temporada.numero, nome: cfg.temporada.nome, iniciadaEm: cfg.temporada.iniciadaEm, encerradaEm: null, atual: true },
		...passadas.map((s) => ({ numero: s.numero, nome: s.nome, iniciadaEm: s.iniciadaEm ?? null, encerradaEm: s.encerradaEm, partidas: s.partidas, atual: false })),
	];
	const pedida = Number(req.query.temporada) || cfg.temporada.numero;
	const by = stats.SORTS[req.query.by] ? req.query.by : "elo";
	let rows;
	let label = stats.SORTS[by].label;
	if (pedida === cfg.temporada.numero) {
		const lb = await stats.leaderboard(guildId, { by, limit: 100 });
		rows = lb.rows.map(linha);
		label = lb.label;
	} else {
		const s = await ValorantSeason.findOne({ guildId, numero: pedida }).lean();
		if (!s) return res.status(404).json({ error: "temporada_nao_encontrada", message: "Temporada não encontrada." });
		rows = (s.classificacao ?? []).slice(0, 100).map((c) => {
			const u = client.users.cache.get(c.userId);
			const [nome, tag] = String(c.riot ?? "").split("#");
			return {
				posicao: c.posicao,
				userId: c.userId,
				nome: c.username ?? u?.globalName ?? u?.username ?? "Jogador",
				avatar: u ? u.displayAvatarURL({ size: 64, extension: "png" }) : null,
				riot: nome && tag ? `${nome}#${tag}` : null,
				rank: null,
				elo: c.elo,
				partidas: c.partidas,
				vitorias: c.vitorias,
				derrotas: Math.max(0, (c.partidas ?? 0) - (c.vitorias ?? 0)),
				winrate: c.partidas ? Math.round(((c.vitorias ?? 0) / c.partidas) * 100) : 0,
				kd: c.kd,
				acs: c.acs,
			};
		});
		label = "ELO final";
	}
	const prefs = await perfil.getPerfis(rows.map((r) => r.userId));
	for (const row of rows) if (prefs.get(row.userId)?.esconderTag && row.riot) row.riot = row.riot.split("#", 1)[0];
	res.json({
		servidor: { ...infoServidor(g), publico: !!cfg.rankingPublico, cor: cfg.corEmbed },
		temporadas,
		temporada: pedida,
		by,
		label,
		rows,
		eu: req.user ? (rows.find((r) => r.userId === req.user.id) ?? null) : null,
	});
});

router.get("/eu", requireAuth, async (req, res) => {
	const client = req.app.locals.client;
	const uid = req.user.id;
	const ativos = new Map((await servidoresAtivos(client)).map((r) => [r.guildId, r]));
	const docs = (await ValorantPlayer.find({ userId: uid }).lean()).filter((d) => ativos.has(d.guildId));
	const servidores = await Promise.all(
		docs.map(async (doc) => {
			const cfg = await getConfig(doc.guildId);
			const [det, total, passadas, pref] = await Promise.all([
				stats.playerDetails(doc.guildId, uid),
				ValorantPlayer.countDocuments({ guildId: doc.guildId, partidas: { $gt: 0 } }),
				ValorantSeason.find({ guildId: doc.guildId, "classificacao.userId": uid }).sort({ numero: -1 }).lean(),
				perfil.getPerfil(uid),
			]);
			const p = serializePlayer(doc);
			if (pref.esconderTag && p.riot) p.riot.tag = null;
			return {
				servidor: { ...infoServidor(client.guilds.cache.get(doc.guildId)), publico: !!cfg.rankingPublico, cor: cfg.corEmbed },
				temporada: { numero: cfg.temporada.numero, nome: cfg.temporada.nome },
				posicao: p.partidas ? det.posicao : null,
				total,
				jogador: linha({ ...p, posicao: det.posicao }),
				agentes: det.agentes.slice(0, 4),
				partidas: det.partidas.slice(0, 6).map((m) => ({ id: m.id, mapa: m.mapa?.nome, splash: m.mapa?.splash, data: m.iniciadaEm, venceu: m.venceu, placar: m.times?.map((t) => t.rounds), kda: m.eu ? `${m.eu.kills}/${m.eu.deaths}/${m.eu.assists}` : null, acs: m.eu?.acs ?? null, agente: m.eu?.agente?.icone ?? null, delta: m.eu?.eloDelta ?? null })),
				temporadas: passadas.map((s) => {
					const c = s.classificacao.find((x) => x.userId === uid);
					return { numero: s.numero, nome: s.nome, encerradaEm: s.encerradaEm, posicao: c?.posicao ?? null, total: s.classificacao.length, elo: c?.elo ?? null, partidas: c?.partidas ?? 0, vitorias: c?.vitorias ?? 0 };
				}),
			};
		})
	);
	servidores.sort((a, b) => (b.jogador.partidas ?? 0) - (a.jogador.partidas ?? 0));
	const riotPlayer = docs.find((d) => d.riot?.puuid);
	const riot = riotPlayer?.riot;
	const pref = riotPlayer ? await perfil.getPerfil(uid) : null;
	res.json({
		usuario: req.user,
		staff: !!req.access?.hasAccess,
		riot: riot ? { nome: riot.nome, tag: pref?.esconderTag ? null : riot.tag, rank: { tier: riot.rank?.tier ?? 0, nome: tierName(riot.rank?.tier ?? 0), icone: tierIcon(riot.rank?.tier ?? 0, "large"), cor: tierColor(riot.rank?.tier ?? 0) } } : null,
		servidores,
	});
});

router.get("/eu/:guildId/perfil.png", requireAuth, limiters.canvas, async (req, res) => {
	const { guildId } = req.params;
	if (!SNOWFLAKE.test(guildId)) return res.status(400).end();
	if (!(await servidoresAtivos(req.app.locals.client)).some((r) => r.guildId === guildId)) return res.status(404).end();
	const visuais = require("./services/visuais");
	const png = await visuais.perfilPng({ guildId, userId: req.user.id, fallback: { username: req.user.globalName ?? req.user.username } });
	if (!png) return res.status(404).end();
	res.set("Content-Type", "image/png").set("Cache-Control", "private, max-age=60").send(png);
});

module.exports = router;
