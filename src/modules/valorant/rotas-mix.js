const { Router } = require("express");
const { z } = require("zod");
const { ChannelType } = require("discord.js");
const ValorantPlayer = require("./models/ValorantPlayer");
const ValorantQueue = require("./models/ValorantQueue");
const ValorantMix = require("./models/ValorantMix");
const { getConfig, updateConfig, getPadrao } = require("./services/config");
const T = require("./services/mix/templates");
const R = require("./services/mix/respostas");
const engine = require("./services/mix/engine");
const canvas = require("./canvas/mix");
const visuais = require("./services/visuais");
const { ESTILOS } = require("./models/ValorantPerfil");
const perfil = require("./services/perfil");
const { serializePlayer } = require("./services/players");
const { tierName, tierIcon, agentIcon } = require("./services/assets");
const { EMOJIS_PADRAO } = require("../../utils/cache");
const { catalogoEmojis } = require("../../handlers/emojis");
const { requireModulePermission: can } = require("../../dashboard/middlewares/auth");
const { limiters } = require("../../dashboard/middlewares/security");
const { audit } = require("../../dashboard/services/audit");

const router = Router({ mergeParams: true });
const P = (perm) => can("valorant", perm);

router.get("/mensagens", P("view"), async (req, res) => {
	const cfg = await getConfig(req.guild.id);
	res.json({
		...T.getCatalog(),
		respostas: R.catalogo(),
		personalizadas: cfg.mensagens ?? {},
		textosPersonalizados: cfg.textos ?? {},
		emojis: catalogoEmojis(),
		emojisPadrao: EMOJIS_PADRAO,
		cor: cfg.corEmbed,
	});
});

router.put("/mensagens/:key", P("config"), async (req, res) => {
	const key = req.params.key;
	if (!T.DEFS[key]) return res.status(404).json({ error: "nao_encontrado", message: "Mensagem desconhecida." });
	const template = req.body?.template;
	let clean = null;
	if (template !== null) {
		try {
			clean = T.sanitizeTemplate(key, template);
		} catch (e) {
			return res.status(400).json({ error: "template_invalido", message: e.message });
		}
	}
	const cfg = await getConfig(req.guild.id);
	const mensagens = { ...(cfg.mensagens ?? {}) };
	if (clean) mensagens[key] = clean;
	else delete mensagens[key];
	await updateConfig(req.guild.id, { mensagens });
	audit(req, clean ? "valorant.message.update" : "valorant.message.reset", { guildId: req.guild.id, target: T.DEFS[key].nome });
	refreshAll(req);
	res.json({ ok: true, template: clean });
});

router.put("/textos", P("config"), async (req, res) => {
	const valor = z.union([z.string().max(1800), z.object({ tipo: z.enum(["texto", "v2"]) }).passthrough(), z.null()]);
	const parsed = z.object({ textos: z.record(z.string(), valor) }).strict().safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: "dados_invalidos", message: "Respostas inválidas." });
	const cfg = await getConfig(req.guild.id);
	const textos = { ...(cfg.textos ?? {}) };
	for (const [k, v] of Object.entries(parsed.data.textos)) {
		if (!R.RESPOSTAS[k]) continue;
		let limpo;
		try {
			limpo = R.normalizar(k, v);
		} catch (e) {
			return res.status(400).json({ error: "resposta_invalida", message: `${R.RESPOSTAS[k].label}: ${e.message}` });
		}
		if (limpo === null) delete textos[k];
		else textos[k] = limpo;
	}
	await updateConfig(req.guild.id, { textos });
	audit(req, "valorant.texts.update", { guildId: req.guild.id, details: { chaves: Object.keys(parsed.data.textos) } });
	res.json({ ok: true, textos });
});

router.get("/respostas/:key/imagem", P("view"), limiters.canvas, async (req, res) => {
	const def = R.RESPOSTAS[req.params.key];
	if (!def?.imagem) return res.status(404).end();
	let png;
	if (def.imagem === "ranking") png = await visuais.rankingPng({ guildId: req.guild.id, guildName: req.guild.name, by: "elo" });
	else if (def.imagem === "perfil") {
		const top = await ValorantPlayer.findOne({ guildId: req.guild.id }, { userId: 1 }).sort({ elo: -1 }).lean();
		png = top ? await visuais.perfilPng({ guildId: req.guild.id, userId: top.userId }) : null;
	} else if (def.imagem === "riot") {
		const cfg = await getConfig(req.guild.id);
		png = await require("./canvas/riot").renderHistoricoRiot({ historico: require("./services/riot").exemplo(), nomeDiscord: "jogador", avatar: "https://cdn.discordapp.com/embed/avatars/2.png", banner: null, accent: cfg.corEmbed });
	} else {
		const s = await sampleSlots(req.guild.id);
		png = await canvas.renderEntrada({ p: { ...s[0], capitao: true }, team: "red", vaga: 1, tamanho: 5, naFila: 7, total: 10, capitao: true, servidor: req.guild.name, proximoMix: 1 });
	}
	if (!png) return res.status(404).end();
	res.set("Content-Type", "image/png").set("Cache-Control", "private, max-age=30").send(png);
});

async function refreshAll(req) {
	const queues = await ValorantQueue.find({ guildId: req.guild.id, messageId: { $ne: null } }, { channelId: 1 }).lean();
	for (const q of queues) engine.refreshQueue(req.app.locals.client, req.guild.id, q.channelId);
}

async function sampleSlots(guildId) {
	const reais = await ValorantPlayer.find({ guildId, "riot.puuid": { $type: "string" } }).sort({ elo: -1 }).limit(10).lean();
	const prefs = await perfil.getPerfis(reais.map((p) => p.userId));
	const catalogo = await perfil.getCards().catch(() => []);
	const nomes = ["brunno", "sova main", "reyna diff", "omen", "killjoy", "jett", "viper", "neon", "clove", "fade"];
	return Array.from({ length: 10 }, (_, i) => {
		const p = reais[i];
		const tier = p?.riot?.rank?.tier ?? 24 - i * 2;
		const card = p ? perfil.cardDoJogador(prefs.get(p.userId), p.riot?.cardId) : catalogo.length ? perfil.cardDoJogador({ vip: true, card: catalogo[(i * 97 + 31) % catalogo.length] }) : null;
		return {
			card: card?.wide ?? null,
			cardLarge: card?.large ?? null,
			id: p?.userId ?? `demo${i}`,
			nome: p?.username ?? nomes[i],
			avatar: p?.avatar ?? `https://cdn.discordapp.com/embed/avatars/${i % 6}.png`,
			riot: p?.riot ? perfil.nomeRiot(p.riot, prefs.get(p.userId)) : `Jogador${i}#BR1`,
			tier,
			tierNome: tierName(tier),
			tierIcon: tierIcon(tier, "large"),
			elo: p?.elo ?? 1340 - i * 37,
		};
	});
}

router.get("/mensagens/:key/imagem", P("view"), limiters.canvas, async (req, res) => {
	const def = T.DEFS[req.params.key];
	if (!def?.imagem) return res.status(404).end();
	const cfg = await getConfig(req.guild.id);
	const s = await sampleSlots(req.guild.id);
	const red = [0, 3, 4, 6, 9].map((i, j) => ({ ...s[i], capitao: j === 0 }));
	const blue = [1, 2, 5, 7, 8].map((i, j) => ({ ...s[i], capitao: j === 0 }));
	const soma = (l) => l.reduce((a, p) => a + p.elo + p.tier * cfg.mix.pesoRank, 0);
	let png;
	if (def.imagem === "fila") {
		png = await canvas.renderQueue({ servidor: req.guild.name, temporada: cfg.temporada.nome, tamanho: 5, proximoMix: 1, red: red.slice(0, 3), blue: blue.slice(0, 4).map((p, j) => ({ ...p, novo: j === 3 })), forcaRed: soma(red.slice(0, 3)), forcaBlue: soma(blue.slice(0, 4)), mapas: cfg.mix.mapas, accent: cfg.corEmbed });
	} else if (def.imagem === "veto") {
		png = await canvas.renderVeto({ numero: 1, modo: "capitaes", vez: "blue", capitaoVez: blue[0].nome, ladoRed: "ataque", mapas: cfg.mix.mapas.map((nome, i) => ({ nome, status: i < Math.floor(cfg.mix.mapas.length / 2) ? "banido" : "livre", time: i % 2 ? "red" : "blue" })) });
	} else if (def.imagem === "partida") {
		png = await canvas.renderMatch({ numero: 1, mapa: req.params.key === "mix_lados" ? null : (cfg.mix.mapas[0] ?? "Ascent"), status: req.params.key === "mix_lados" ? "ESCOLHA DE LADO" : "EM JOGO", red, blue, ladoRed: req.params.key === "mix_lados" ? null : "ataque", forcaRed: soma(red), forcaBlue: soma(blue) });
	} else {
		const agentes = ["add6443a-41bd-e414-f6ad-e58d267f4e95", "320b2a48-4d9b-a075-30f1-1f93a9b638fa", "8e253930-4c05-31dd-1b6c-968525494517", "569fdd95-4d10-43ab-ca70-79becc718b46", "117ed9e3-49f3-6512-3ccf-0cada7e3823b"];
		const st = (p, j, win) => ({ nome: p.nome, riot: p.riot, avatar: p.avatar, card: p.card, agentIcon: agentIcon(agentes[j]), k: 24 - j * 3, d: 12 + j, a: 5 + j, acs: 286 - j * 25, delta: win ? 30 - j * 3 : -(18 + j * 3), mvp: win && j === 0 });
		png = await canvas.renderResult({ numero: 1, mapa: cfg.mix.mapas[0] ?? "Ascent", placar: { red: 13, blue: 8 }, vencedor: "red", duracaoMin: 35, red: red.map((p, j) => st(p, j, true)), blue: blue.map((p, j) => st(p, j, false)) });
	}
	res.set("Content-Type", "image/png").set("Cache-Control", "private, max-age=30").send(png);
});

router.get("/mix", P("view"), async (req, res) => {
	const [queues, mixes] = await Promise.all([
		ValorantQueue.find({ guildId: req.guild.id }).lean(),
		ValorantMix.find({ guildId: req.guild.id, status: { $in: engine.ACTIVE } }).sort({ numero: -1 }).lean(),
	]);
	const ids = [...new Set([...queues, ...mixes].flatMap((x) => [...x.red, ...x.blue]))];
	const players = new Map((await ValorantPlayer.find({ guildId: req.guild.id, userId: { $in: ids } }).lean()).map((p) => [p.userId, serializePlayer(p)]));
	const pl = (id) => players.get(id) ?? { userId: id, username: null, avatar: null, elo: 0, riot: null };
	res.json({
		filas: queues.map((q) => ({
			channelId: q.channelId,
			channelName: req.guild.channels.cache.get(q.channelId)?.name ?? null,
			publicada: !!q.messageId,
			tamanho: q.tamanho,
			red: q.red.map(pl),
			blue: q.blue.map(pl),
		})),
		mixes: mixes.map((m) => ({ id: String(m._id), numero: m.numero, status: m.status, mapa: m.mapa, ladoRed: m.ladoRed, tamanho: m.tamanho, iniciadoEm: m.iniciadoEm, red: m.red.map(pl), blue: m.blue.map(pl) })),
	});
});

router.post("/mix/:mixId/cancelar", P("matches"), async (req, res) => {
	if (!/^[0-9a-f]{24}$/i.test(req.params.mixId)) return res.status(400).json({ error: "id_invalido" });
	const mix = await ValorantMix.findOne({ _id: req.params.mixId, guildId: req.guild.id }).lean();
	if (!mix) return res.status(404).json({ error: "nao_encontrado", message: "Mix não encontrado." });
	try {
		await engine.cancelMix(req.app.locals.client, mix._id, { id: req.user.id }, { byPanel: true });
	} catch (e) {
		return res.status(409).json({ error: "mix", message: e.message });
	}
	audit(req, "valorant.mix.cancel", { guildId: req.guild.id, target: `Mix #${mix.numero}` });
	res.json({ ok: true });
});

router.post("/fila/publicar", P("config"), limiters.discord, async (req, res) => {
	const cfg = await getConfig(req.guild.id);
	const channelId = req.body?.channelId ?? cfg.canais.fila;
	if (!channelId) return res.status(400).json({ error: "sem_canal", message: "Defina o canal da fila nas configurações primeiro." });
	const ch = req.guild.channels.cache.get(channelId);
	if (!ch || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(ch.type)) return res.status(400).json({ error: "canal_invalido", message: "Canal inválido." });
	try {
		await engine.publishQueue(req.app.locals.client, req.guild.id, channelId, req.user.id);
	} catch (e) {
		return res.status(502).json({ error: "discord", message: `Não foi possível publicar: ${e.message}` });
	}
	audit(req, "valorant.queue.publish", { guildId: req.guild.id, target: `#${ch.name}` });
	res.json({ ok: true, channelId });
});

router.get("/cards/perfil.png", P("view"), limiters.canvas, async (req, res) => {
	const userId = /^\d{17,20}$/.test(String(req.query.userId ?? "")) ? String(req.query.userId) : null;
	const p = userId
		? await ValorantPlayer.exists({ guildId: req.guild.id, userId })
		: await ValorantPlayer.findOne({ guildId: req.guild.id }, { userId: 1 }).sort({ elo: -1 }).lean();
	if (!p) return res.status(404).end();
	const estilo = ESTILOS.includes(req.query.estilo) ? req.query.estilo : undefined;
	const png = await visuais.perfilPng({ guildId: req.guild.id, userId: userId ?? p.userId, estilo });
	res.set("Content-Type", "image/png").send(png);
});

const galeriaCache = new Map();
const galeriaRenderizando = new Map();
const GALERIA_TTL = 10 * 60_000;
const MINI = [640, 360];
function chaveGaleria(req, cfg, padrao) {
	const { ESTILOS_CANVAS } = require("./models/ValorantConfig");
	const estilo = ESTILOS_CANVAS.includes(req.query.estilo) ? req.query.estilo : "classico";
	const layout = ESTILOS.includes(req.query.layout) ? req.query.layout : "classico";
	const vip = req.query.vip !== "0";
	return { estilo, layout, vip, mini: req.query.mini === "1", key: [req.guild.id, req.params.tipo, estilo, layout, vip ? 1 : 0, cfg.corEmbed, req.guild.name, padrao].join("|") };
}
function guardarGaleria(key, buf) {
	if (galeriaCache.size > 400) galeriaCache.delete(galeriaCache.keys().next().value);
	galeriaCache.set(key, { buf, exp: Date.now() + GALERIA_TTL });
}
const cacheGaleria = (key) => {
	const hit = galeriaCache.get(key);
	return hit && hit.exp > Date.now() ? hit.buf : null;
};
async function miniatura(buf) {
	const { createCanvas, loadImage } = require("@napi-rs/canvas");
	const img = await loadImage(buf);
	const c = createCanvas(MINI[0], MINI[1]);
	const ctx = c.getContext("2d");
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(img, 0, 0, MINI[0], MINI[1]);
	return c.encode("jpeg", 82);
}
const enviarJpeg = (res, buf) => res.set("Content-Type", "image/jpeg").set("Cache-Control", "private, max-age=600").send(buf);

router.get(
	"/galeria/:tipo.jpg",
	P("view"),
	async (req, res, next) => {
		const galeria = require("./services/galeria");
		if (!galeria.TIPOS.includes(req.params.tipo)) return res.status(404).end();
		const [cfg, padrao] = await Promise.all([getConfig(req.guild.id), getPadrao()]);
		const k = chaveGaleria(req, cfg, padrao.cardPadrao?.uuid);
		req.galeria = { ...k, cfg };
		const pronta = cacheGaleria(k.mini ? `${k.key}|mini` : k.key);
		if (pronta) return enviarJpeg(res, pronta);
		const cheia = k.mini ? cacheGaleria(k.key) : null;
		if (cheia) {
			const m = await miniatura(cheia);
			guardarGaleria(`${k.key}|mini`, m);
			return enviarJpeg(res, m);
		}
		const andamento = galeriaRenderizando.get(k.key);
		if (andamento) {
			const buf = await andamento.catch(() => null);
			if (!buf) return res.status(404).end();
			if (!k.mini) return enviarJpeg(res, buf);
			const m = await miniatura(buf);
			guardarGaleria(`${k.key}|mini`, m);
			return enviarJpeg(res, m);
		}
		next();
	},
	limiters.canvas,
	async (req, res) => {
		const galeria = require("./services/galeria");
		const { estilo, layout, vip, key, cfg, mini } = req.galeria;
		const p = galeria.render(req.params.tipo, { estilo, layout, vip, accent: cfg.corEmbed, servidor: req.guild.name, formato: "jpeg" });
		galeriaRenderizando.set(key, p);
		let buf;
		try {
			buf = await p;
		} finally {
			galeriaRenderizando.delete(key);
		}
		if (!buf) return res.status(404).end();
		guardarGaleria(key, buf);
		if (!mini) return enviarJpeg(res, buf);
		const m = await miniatura(buf);
		guardarGaleria(`${key}|mini`, m);
		enviarJpeg(res, m);
	}
);

router.get("/cards/ranking.png", P("view"), limiters.canvas, async (req, res) => {
	const by = ["elo", "kd", "acs", "winrate", "hs", "vitorias", "mvps", "rank"].includes(req.query.by) ? req.query.by : "elo";
	const png = await visuais.rankingPng({ guildId: req.guild.id, guildName: req.guild.name, by });
	res.set("Content-Type", "image/png").send(png);
});

module.exports = router;
