const { Router } = require("express");
const { version: djsVersion } = require("discord.js");
const Guild = require("../../../database/models/Guild");
const AuditLog = require("../../../database/models/AuditLog");
const AccessGroup = require("../../../database/models/AccessGroup");
const { getDatabaseStatus } = require("../../../database");
const { getCacheStats } = require("../../../utils/cache");
const { effectiveStatus, toPlain } = require("../../../services/guilds");
const henrik = require("../../../modules/valorant/services/henrik");

const router = Router();
const DAY = 864e5;

router.get("/geral", async (req, res) => {
	const client = req.app.locals.client;
	const ready = client.isReady();
	const mem = process.memoryUsage();
	const recs = (await Guild.find({ presente: true }).lean()).map(toPlain);
	const status = { ativo: 0, pendente: 0, expirado: 0, suspenso: 0 };
	const alertas = [];
	for (const r of recs) {
		const st = effectiveStatus(r);
		status[st]++;
		const base = { id: r.guildId, name: r.nome, icon: r.icone };
		if (st === "pendente") alertas.push({ ...base, tipo: "pendente", desde: r.entrouEm });
		else if (st === "expirado") alertas.push({ ...base, tipo: "expirado", desde: r.expiraEm });
		else if (st === "ativo" && r.expiraEm && new Date(r.expiraEm) - Date.now() < 3 * DAY) {
			alertas.push({ ...base, tipo: "expirando", em: r.expiraEm });
		}
	}
	res.json({
		bot: {
			ready,
			tag: ready ? client.user.tag : null,
			avatar: ready ? client.user.displayAvatarURL({ size: 128 }) : null,
			banner: ready ? client.user.bannerURL({ size: 512 }) : null,
			ping: ready ? client.ws.ping : null,
			uptimeMs: client.uptime ?? 0,
			servidores: client.guilds.cache.size,
			membros: client.guilds.cache.reduce((a, g) => a + (g.memberCount ?? 0), 0),
			comandos: client.commands?.size ?? 0,
		},
		servidores: status,
		alertas,
		grupos: await AccessGroup.countDocuments(),
		database: getDatabaseStatus(),
		cache: getCacheStats(),
		henrik: await henrik.getStatus(),
		process: {
			node: process.version,
			discordjs: djsVersion,
			uptimeMs: Math.round(process.uptime() * 1000),
			rssMb: Math.round(mem.rss / 1048576),
			heapMb: Math.round(mem.heapUsed / 1048576),
		},
	});
});

router.get("/auditoria", async (req, res) => {
	const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 200);
	const filter = {};
	if (/^\d{17,20}$/.test(String(req.query.guildId ?? ""))) filter.guildId = req.query.guildId;
	if (/^[a-z_.]{2,40}$/.test(String(req.query.acao ?? ""))) filter.action = { $regex: `^${req.query.acao}` };
	const logs = await AuditLog.find(filter, { ip: 0 }).sort({ createdAt: -1 }).limit(limit).lean();
	res.json({ logs });
});

module.exports = router;
