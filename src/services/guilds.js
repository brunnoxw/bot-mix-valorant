const Guild = require("../database/models/Guild");
const { createLogger } = require("../utils/logger");

const log = createLogger("SERVIDORES");
const TTL = 30_000;
const cache = new Map();

function effectiveStatus(rec) {
	if (!rec) return "pendente";
	if (rec.status === "ativo" && rec.expiraEm && new Date(rec.expiraEm).getTime() <= Date.now()) return "expirado";
	return rec.status;
}

const toPlain = (doc) => {
	if (!doc) return null;
	const o = typeof doc.toObject === "function" ? doc.toObject() : doc;
	const mods = o.modulos instanceof Map ? Object.fromEntries(o.modulos) : (o.modulos ?? {});
	return { ...o, modulos: mods };
};

async function getGuildRecord(guildId) {
	const hit = cache.get(guildId);
	if (hit && Date.now() - hit.at < TTL) return hit.rec;
	const rec = toPlain(await Guild.findOne({ guildId }).lean());
	cache.set(guildId, { rec, at: Date.now() });
	return rec;
}

const invalidateGuild = (guildId) => (guildId ? cache.delete(guildId) : cache.clear());

async function isGuildActive(guildId) {
	return effectiveStatus(await getGuildRecord(guildId)) === "ativo";
}

async function isModuleEnabled(guildId, slug) {
	const rec = await getGuildRecord(guildId);
	return effectiveStatus(rec) === "ativo" && !!rec?.modulos?.[slug];
}

async function enabledModules(guildId) {
	const rec = await getGuildRecord(guildId);
	if (effectiveStatus(rec) !== "ativo") return [];
	return Object.entries(rec?.modulos ?? {})
		.filter(([, on]) => on)
		.map(([slug]) => slug);
}

async function upsertFromDiscord(guild, { present = true } = {}) {
	const $set = {
		nome: guild.name,
		icone: guild.iconURL?.({ size: 128, extension: "png" }) ?? null,
		donoId: guild.ownerId ?? null,
		membros: guild.memberCount ?? 0,
		presente: present,
		saiuEm: present ? null : new Date(),
	};
	const rec = await Guild.findOneAndUpdate(
		{ guildId: guild.id },
		{ $set, $setOnInsert: { guildId: guild.id, entrouEm: new Date(), status: "pendente" } },
		{ upsert: true, returnDocument: "after", lean: true }
	);
	invalidateGuild(guild.id);
	return toPlain(rec);
}

async function expireOverdue() {
	const vencidos = await Guild.find({ status: "ativo", expiraEm: { $ne: null, $lte: new Date() } }, { guildId: 1, nome: 1 }).lean();
	if (!vencidos.length) return [];
	await Guild.updateMany({ guildId: { $in: vencidos.map((g) => g.guildId) } }, { $set: { status: "expirado" } });
	for (const g of vencidos) {
		invalidateGuild(g.guildId);
		log.warn(`Autorização de ${g.nome} (${g.guildId}) expirou.`);
	}
	return vencidos.map((g) => g.guildId);
}

module.exports = {
	effectiveStatus,
	getGuildRecord,
	invalidateGuild,
	isGuildActive,
	isModuleEnabled,
	enabledModules,
	upsertFromDiscord,
	expireOverdue,
	toPlain,
};
