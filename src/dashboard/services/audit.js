const AuditLog = require("../../database/models/AuditLog");
const { createLogger } = require("../../utils/logger");

const log = createLogger("AUDIT");

function audit(req, action, { guildId = null, target = null, details = null } = {}) {
	AuditLog.create({
		userId: req.user?.id ?? "desconhecido",
		username: req.user?.username ?? null,
		action,
		guildId,
		target,
		details,
		ip: req.ip ?? null,
	}).catch((e) => log.error("Falha ao gravar auditoria:", e.message));
	log.verbose(`${req.user?.username} → ${action}${guildId ? ` (${guildId})` : ""}`);
}

module.exports = { audit };
