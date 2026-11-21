const { SESSION_COOKIE, verifySession, baseCookie } = require("../config/jwt");
const { resolveAccess, can, permsFor } = require("../services/access");
const { deniedMessage } = require("../config/permissions");
const { getGuildRecord, effectiveStatus } = require("../../services/guilds");

async function authenticate(req, res, next) {
	const session = verifySession(req.cookies?.[SESSION_COOKIE]);
	if (!session) {
		if (req.cookies?.[SESSION_COOKIE]) res.clearCookie(SESSION_COOKIE, baseCookie);
		return next();
	}
	try {
		const access = await resolveAccess(session.id);
		req.user = session;
		req.access = access;
		next();
	} catch (e) {
		next(e);
	}
}

function requireAuth(req, res, next) {
	if (req.user) return next();
	return res.status(401).json({
		error: req.accessRevoked ? "acesso_revogado" : "nao_autenticado",
		message: req.accessRevoked ? "Seu acesso ao painel foi removido." : "Faça login para continuar.",
	});
}

function requireOwner(req, res, next) {
	if (!req.user) return requireAuth(req, res, next);
	if (req.access.isOwner) return next();
	return res.status(403).json({ error: "sem_permissao", message: "Área exclusiva do dono do bot.", permissionDenied: true });
}

async function loadGuild(req, res, next) {
	if (!req.user) return requireAuth(req, res, next);
	const { guildId } = req.params;
	if (!/^\d{17,20}$/.test(guildId)) return res.status(400).json({ error: "guild_invalida" });
	const guild = req.app.locals.client.guilds.cache.get(guildId);
	if (!guild) return res.status(404).json({ error: "guild_nao_encontrada", message: "O bot não está neste servidor." });
	const rec = await getGuildRecord(guildId);
	const status = effectiveStatus(rec);
	if (status !== "ativo") {
		return res.status(403).json({ error: "servidor_inativo", status, message: `Este servidor está ${status} no bot.` });
	}
	if (!req.access.isOwner && permsFor(req.access, guildId).size === 0) {
		return res.status(403).json({ error: "sem_permissao", message: "Você não tem acesso a este servidor.", permissionDenied: true });
	}
	req.guild = guild;
	req.guildRecord = rec;
	next();
}

function requireModuleEnabled(slug) {
	return (req, res, next) => {
		if (!req.guildRecord?.modulos?.[slug]) {
			return res.status(403).json({ error: "modulo_desligado", message: "Este sistema não está ligado neste servidor." });
		}
		next();
	};
}

function requireModulePermission(slug, perm) {
	return (req, res, next) => {
		if (can(req.access, req.guild?.id, slug, perm)) return next();
		return res.status(403).json({
			error: "sem_permissao",
			message: deniedMessage(slug, perm),
			permissionDenied: true,
			required: `${slug}:${perm}`,
		});
	};
}

module.exports = { authenticate, requireAuth, requireOwner, loadGuild, requireModuleEnabled, requireModulePermission };
