const { Router } = require("express");
const { z } = require("zod");
const { ChannelType } = require("discord.js");
const ValorantPlayer = require("./models/ValorantPlayer");
const ValorantMatch = require("./models/ValorantMatch");
const { MAPAS, REGIOES, ESTILOS_CANVAS } = require("./models/ValorantConfig");
const { getConfig, updateConfig, getPadrao } = require("./services/config");
const { eloSchema, rankingSchema } = require("./schemas");
const players = require("./services/players");
const matches = require("./services/matches");
const stats = require("./services/stats");
const seasons = require("./services/seasons");
const henrik = require("./services/henrik");
const { requireModulePermission: can } = require("../../dashboard/middlewares/auth");
const { limiters } = require("../../dashboard/middlewares/security");
const { audit } = require("../../dashboard/services/audit");
const perfil = require("./services/perfil");

const router = Router({ mergeParams: true });
router.use(require("./rotas-mix"));
const P = (perm) => can("valorant", perm);
const snow = z.string().regex(/^\d{17,20}$/);
const int = (v, d, min, max) => Math.min(max, Math.max(min, Number.parseInt(v, 10) || d));

function bad(res, parsed) {
	return res.status(400).json({
		error: "dados_invalidos",
		message: parsed.error.issues[0]?.message ?? "Dados inválidos.",
		issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
	});
}

async function perfilDe(guild, userId) {
	try {
		const m = await guild.members.fetch(userId);
		return { username: m.displayName ?? m.user.username, avatar: m.displayAvatarURL({ size: 128, extension: "png" }) };
	} catch {
		return null;
	}
}

router.get("/membros", P("view"), limiters.busca, async (req, res) => {
	const q = String(req.query.q ?? "").trim().slice(0, 40);
	const soVinculados = req.query.vinculados === "1";
	const out = new Map();
	const add = (id, d) => out.set(id, { id, ...out.get(id), ...d });

	if (!q) {
		const rows = await ValorantPlayer.find({ guildId: req.guild.id, "riot.puuid": { $type: "string" } })
			.sort({ elo: -1 })
			.limit(15)
			.lean();
		for (const p of rows) add(p.userId, { nome: p.username ?? p.userId, avatar: p.avatar ?? null, noServidor: true });
	} else if (/^\d{17,20}$/.test(q)) {
		try {
			const m = await req.guild.members.fetch(q);
			add(m.id, { nome: m.displayName, username: m.user.username, avatar: m.displayAvatarURL({ size: 64 }), bot: m.user.bot, noServidor: true });
		} catch {
		}
	} else {
		try {
			const found = await req.guild.members.search({ query: q, limit: 15 });
			for (const m of found.values()) add(m.id, { nome: m.displayName, username: m.user.username, avatar: m.displayAvatarURL({ size: 64 }), bot: m.user.bot, noServidor: true });
		} catch {
		}
		const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
		const rows = await ValorantPlayer.find({ guildId: req.guild.id, $or: [{ username: rx }, { "riot.nome": rx }] }).limit(10).lean();
		for (const p of rows) if (!out.has(p.userId)) add(p.userId, { nome: p.username ?? p.userId, avatar: p.avatar ?? null, noServidor: true });
	}

	const ids = [...out.keys()];
	const vinc = await ValorantPlayer.find({ guildId: req.guild.id, userId: { $in: ids } }, { userId: 1, riot: 1 }).lean();
	const riot = new Map(vinc.filter((p) => p.riot?.puuid).map((p) => [p.userId, `${p.riot.nome}#${p.riot.tag}`]));
	let usuarios = [...out.values()].map((u) => ({ ...u, extra: riot.get(u.id) }));
	if (soVinculados) usuarios = usuarios.filter((u) => u.extra);
	res.json({ usuarios: usuarios.filter((u) => !u.bot).slice(0, 20) });
});

router.get("/overview", P("view"), async (req, res) => {
	res.json(await stats.overview(req.guild.id));
});

router.get("/leaderboard", P("view"), async (req, res) => {
	const by = stats.SORTS[req.query.by] ? req.query.by : "elo";
	const result = await stats.leaderboard(req.guild.id, {
			by,
			limit: int(req.query.limit, 25, 1, 100),
			skip: int(req.query.skip, 0, 0, 100000),
			search: String(req.query.search ?? "").slice(0, 40),
		});
	const prefs = await perfil.getPerfis(result.rows.map((p) => p.userId));
	for (const p of result.rows) if (prefs.get(p.userId)?.esconderTag && p.riot) p.riot.tag = null;
	res.json(result);
});

router.get("/players", P("view"), async (req, res) => {
	const filter = { guildId: req.guild.id };
	const search = String(req.query.search ?? "").trim().slice(0, 40);
	if (search) {
		const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
		filter.$or = [{ username: rx }, { "riot.nome": rx }, { userId: search }];
	}
	if (req.query.vinculo === "sim") filter["riot.puuid"] = { $type: "string" };
	if (req.query.vinculo === "nao") filter.riot = null;
	const limit = int(req.query.limit, 25, 1, 100);
	const skip = int(req.query.skip, 0, 0, 100000);
	const [total, rows] = await Promise.all([
		ValorantPlayer.countDocuments(filter),
		ValorantPlayer.find(filter).sort({ elo: -1, partidas: -1 }).skip(skip).limit(limit).lean(),
	]);
	const prefs = await perfil.getPerfis(rows.map((p) => p.userId));
	const serialized = rows.map(players.serializePlayer);
	for (const p of serialized) if (prefs.get(p.userId)?.esconderTag && p.riot) p.riot.tag = null;
	res.json({ total, rows: serialized });
});

router.get("/players/:userId", P("view"), async (req, res) => {
	const p = await ValorantPlayer.findOne({ guildId: req.guild.id, userId: req.params.userId }).lean();
	if (!p) return res.status(404).json({ error: "nao_encontrado", message: "Jogador não encontrado." });
	const player = players.serializePlayer(p);
	if ((await perfil.getPerfil(p.userId)).esconderTag && player.riot) player.riot.tag = null;
	res.json({ player, ...(await stats.playerDetails(req.guild.id, p.userId)) });
});

router.post("/players/link", P("players"), limiters.discord, async (req, res) => {
	const parsed = z.object({ userId: snow, riotId: z.string().min(5).max(22) }).strict().safeParse(req.body);
	if (!parsed.success) return bad(res, parsed);
	const perfil = await perfilDe(req.guild, parsed.data.userId);
	if (!perfil) return res.status(404).json({ error: "membro", message: "Esse ID não é membro deste servidor." });
	const player = await players.linkPlayer({ guildId: req.guild.id, ...parsed.data, perfil });
	audit(req, "valorant.player.link", { guildId: req.guild.id, target: `${player.riot.nome}#${player.riot.tag}`, details: { userId: player.userId } });
	res.status(201).json({ player });
});

router.post("/players/:userId/sync", P("players"), limiters.discord, async (req, res) => {
	const perfil = await perfilDe(req.guild, req.params.userId);
	if (perfil) await ValorantPlayer.updateOne({ guildId: req.guild.id, userId: req.params.userId }, { $set: perfil });
	res.json({ player: await players.syncPlayer(req.guild.id, req.params.userId) });
});

router.patch("/players/:userId", P("players"), async (req, res) => {
	const parsed = z
		.object({
			elo: z.number().int().min(0).max(100000).optional(),
			vitorias: z.number().int().min(0).max(100000).optional(),
			derrotas: z.number().int().min(0).max(100000).optional(),
		})
		.strict()
		.safeParse(req.body);
	if (!parsed.success) return bad(res, parsed);
	const player = await players.adjustPlayer(req.guild.id, req.params.userId, parsed.data);
	audit(req, "valorant.player.adjust", { guildId: req.guild.id, target: player.username ?? player.userId, details: parsed.data });
	res.json({ player });
});

router.post("/players/:userId/reset", P("players"), async (req, res) => {
	const player = await players.resetPlayer(req.guild.id, req.params.userId);
	audit(req, "valorant.player.reset", { guildId: req.guild.id, target: player.username ?? player.userId });
	res.json({ player });
});

router.delete("/players/:userId/link", P("players"), async (req, res) => {
	await players.unlinkPlayer(req.guild.id, req.params.userId);
	audit(req, "valorant.player.unlink", { guildId: req.guild.id, target: req.params.userId });
	res.json({ ok: true });
});

router.get("/matches", P("view"), async (req, res) => {
	const cfg = await getConfig(req.guild.id);
	const temporada = req.query.temporada ? int(req.query.temporada, cfg.temporada.numero, 1, 100000) : cfg.temporada.numero;
	const filter = { guildId: req.guild.id, temporada };
	if (req.query.status === "anulada" || req.query.status === "valida") filter.status = req.query.status;
	const limit = int(req.query.limit, 20, 1, 50);
	const skip = int(req.query.skip, 0, 0, 100000);
	const [total, rows] = await Promise.all([
		ValorantMatch.countDocuments(filter),
		ValorantMatch.find(filter).sort({ iniciadaEm: -1 }).skip(skip).limit(limit).lean(),
	]);
	res.json({ total, temporada, rows: rows.map(matches.serializeMatch) });
});

router.get("/matches/recent", P("matches"), limiters.discord, async (req, res) => {
	if (!/^\d{17,20}$/.test(String(req.query.userId))) return res.status(400).json({ error: "id_invalido" });
	res.json({ partidas: await matches.recentCustomsFor(req.guild.id, req.query.userId) });
});

router.get("/matches/:id", P("view"), async (req, res) => {
	if (!/^[0-9a-f]{24}$/i.test(req.params.id)) return res.status(400).json({ error: "id_invalido" });
	const m = await ValorantMatch.findOne({ guildId: req.guild.id, _id: req.params.id }).lean();
	if (!m) return res.status(404).json({ error: "nao_encontrado", message: "Partida não encontrada." });
	res.json({ match: matches.serializeMatch(m) });
});

const matchIdSchema = z.object({ matchId: z.string().regex(matches.MATCH_ID_RE, "ID de partida inválido") }).strict();

router.post("/matches/preview", P("matches"), limiters.discord, async (req, res) => {
	const parsed = matchIdSchema.safeParse(req.body);
	if (!parsed.success) return bad(res, parsed);
	res.json(await matches.previewImport(req.guild.id, parsed.data.matchId));
});

router.post("/matches/import", P("matches"), limiters.discord, async (req, res) => {
	const parsed = matchIdSchema.safeParse(req.body);
	if (!parsed.success) return bad(res, parsed);
	const match = await matches.importMatch(req.guild.id, parsed.data.matchId, req.user.id);
	audit(req, "valorant.match.import", { guildId: req.guild.id, target: `${match.mapa.nome} (${match.matchId})` });
	res.status(201).json({ match });
});

router.post("/matches/:id/void", P("matches"), async (req, res) => {
	if (!/^[0-9a-f]{24}$/i.test(req.params.id)) return res.status(400).json({ error: "id_invalido" });
	await matches.voidMatch(req.guild.id, req.params.id, req.user.id);
	audit(req, "valorant.match.void", { guildId: req.guild.id, target: req.params.id });
	res.json({ ok: true });
});

router.get("/seasons", P("view"), async (req, res) => {
	const cfg = await getConfig(req.guild.id);
	res.json({ atual: cfg.temporada, encerradas: await seasons.listSeasons(req.guild.id) });
});

router.get("/seasons/:numero", P("view"), async (req, res) => {
	const s = await seasons.getSeason(req.guild.id, int(req.params.numero, 0, 0, 100000));
	if (!s) return res.status(404).json({ error: "nao_encontrado", message: "Temporada não encontrada." });
	res.json({ temporada: s });
});

router.post("/seasons/end", P("seasons"), async (req, res) => {
	const parsed = z
		.object({
			confirmacao: z.string(),
			proximoNome: z.string().trim().max(40).optional(),
			suavizacao: z.number().min(0).max(1).default(0),
		})
		.strict()
		.safeParse(req.body);
	if (!parsed.success) return bad(res, parsed);
	const cfg = await getConfig(req.guild.id);
	if (parsed.data.confirmacao !== cfg.temporada.nome) {
		return res.status(400).json({ error: "confirmacao", message: `Digite exatamente "${cfg.temporada.nome}" para confirmar.` });
	}
	const result = await seasons.endSeason(req.guild.id, parsed.data, req.user.id);
	audit(req, "valorant.season.end", { guildId: req.guild.id, target: cfg.temporada.nome, details: result });
	res.json(result);
});

const TEXT = new Set([ChannelType.GuildText, ChannelType.GuildAnnouncement]);
const CHANNEL_RULES = {
	fila: (c) => TEXT.has(c.type),
	resultados: (c) => TEXT.has(c.type),
	partidas: (c) => TEXT.has(c.type),
	logs: (c) => TEXT.has(c.type),
	categoriaPartidas: (c) => c.type === ChannelType.GuildCategory,
	lobbyVoz: (c) => c.type === ChannelType.GuildVoice,
};

function guildMeta(guild) {
	const channels = guild.channels.cache
		.filter((c) => TEXT.has(c.type) || c.type === ChannelType.GuildVoice || c.type === ChannelType.GuildCategory)
		.map((c) => ({
			id: c.id,
			name: c.name,
			type: c.type === ChannelType.GuildCategory ? "category" : c.type === ChannelType.GuildVoice ? "voice" : "text",
			parentId: c.parentId,
			position: c.rawPosition,
		}))
		.sort((a, b) => a.position - b.position);
	const roles = guild.roles.cache
		.filter((r) => r.id !== guild.id && !r.managed)
		.map((r) => ({ id: r.id, name: r.name, color: r.hexColor, position: r.position }))
		.sort((a, b) => b.position - a.position);
	return { channels, roles, maps: MAPAS, regioes: REGIOES };
}

router.get("/config", P("view"), async (req, res) => {
	const [config, padrao] = await Promise.all([getConfig(req.guild.id), getPadrao()]);
	res.json({ config, meta: { ...guildMeta(req.guild), padrao } });
});

const id = snow.nullable();
const configSchema = z
	.object({
		corEmbed: z.string().regex(/^#[0-9a-fA-F]{6}$/),
		regiao: z.enum(REGIOES),
		canais: z.object({ fila: id, resultados: id, partidas: id, logs: id, categoriaPartidas: id, lobbyVoz: id }).partial().strict(),
		cargos: z.object({ jogador: id, staff: id, ping: id }).partial().strict(),
		mix: z
			.object({
				jogadoresPorTime: z.number().int().min(2, "O mix vai de 2v2 a 5v5.").max(5),
				modoSelecao: z.enum(["capitaes", "aleatorio", "balanceado"]),
				modoMapa: z.enum(["votacao", "aleatorio", "capitaes"]),
				mapas: z.array(z.enum(MAPAS)).min(1),
				tempoAceitarSeg: z.number().int().min(15).max(600),
				criarCanaisVoz: z.boolean(),
				moverJogadores: z.boolean(),
				pesoRank: z.number().int().min(0).max(100),
				quemInicia: z.enum(["jogadores", "staff"]),
			})
			.partial()
			.strict(),
		pontosPersonalizados: z.boolean(),
		rankingPublico: z.boolean(),
		visual: z.object(Object.fromEntries(["fila", "veto", "partida", "resultado", "entrada", "ranking", "perfil"].map((k) => [k, z.enum(ESTILOS_CANVAS)]))).partial().strict(),
		elo: eloSchema,
		ranking: rankingSchema,
		temporada: z.object({ nome: z.string().trim().min(1).max(40) }).partial().strict(),
	})
	.partial()
	.strict();

router.put("/config", P("config"), async (req, res) => {
	const parsed = configSchema.safeParse(req.body);
	if (!parsed.success) return bad(res, parsed);
	const data = parsed.data;
	for (const [key, value] of Object.entries(data.canais ?? {})) {
		if (value === null) continue;
		const ch = req.guild.channels.cache.get(value);
		if (!ch || !CHANNEL_RULES[key](ch)) return res.status(400).json({ error: "canal_invalido", message: `Canal inválido em "${key}".` });
	}
	for (const [key, value] of Object.entries(data.cargos ?? {})) {
		if (value === null) continue;
		const role = req.guild.roles.cache.get(value);
		if (!role || role.managed || role.id === req.guild.id) {
			return res.status(400).json({ error: "cargo_invalido", message: `Cargo inválido em "${key}".` });
		}
	}
	const $set = {};
	if (data.corEmbed) $set.corEmbed = data.corEmbed.toUpperCase();
	if (data.regiao) $set.regiao = data.regiao;
	if (typeof data.rankingPublico === "boolean") $set.rankingPublico = data.rankingPublico;
	const personaliza = data.pontosPersonalizados ?? (data.elo || data.ranking ? true : undefined);
	if (personaliza !== undefined) $set.pontosPersonalizados = personaliza;
	if (personaliza === false) {
		data.elo = undefined;
		data.ranking = undefined;
	}
	for (const group of ["canais", "cargos", "mix", "elo", "ranking", "temporada", "visual"]) {
		for (const [k, v] of Object.entries(data[group] ?? {})) $set[`${group}.${k}`] = v;
	}
	if (!Object.keys($set).length) return res.status(400).json({ error: "nada_para_salvar" });
	const config = await updateConfig(req.guild.id, $set);
	audit(req, "valorant.config.update", { guildId: req.guild.id, target: req.guild.name, details: $set });
	res.json({ config });
});

router.use((err, _req, res, next) => {
	if (err instanceof henrik.HenrikError || err instanceof players.PlayerError) {
		return res.status(err.status >= 400 && err.status < 600 ? err.status : 400).json({ error: "valorant", message: err.message });
	}
	if (err?.code === 11000) return res.status(409).json({ error: "duplicado", message: "Registro duplicado." });
	next(err);
});

module.exports = router;
