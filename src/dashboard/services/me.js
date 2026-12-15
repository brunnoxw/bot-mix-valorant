const Guild = require("../../database/models/Guild");
const { listModules } = require("../../modules");
const { effectiveStatus, toPlain } = require("../../services/guilds");
const { permsFor } = require("./access");

async function accessibleGuilds(client, access) {
	const recs = (await Guild.find({ presente: true }).lean()).map(toPlain);
	const out = [];
	for (const rec of recs) {
		if (effectiveStatus(rec) !== "ativo") continue;
		const guild = client.guilds.cache.get(rec.guildId);
		if (!guild) continue;
		const perms = permsFor(access, rec.guildId);
		if (!access.isOwner && perms.size === 0) continue;
		const modulos = listModules()
			.filter(({ manifest }) => rec.modulos?.[manifest.slug])
			.map(({ manifest }) => ({
				slug: manifest.slug,
				nome: manifest.nome,
				icone: manifest.icone,
				cor: manifest.cor,
				permissoes: manifest.permissoes.map((p) => p.slug).filter((s) => perms.has(`${manifest.slug}:${s}`)),
			}))
			.filter((m) => m.permissoes.length);
		out.push({
			id: guild.id,
			name: guild.name,
			icon: guild.iconURL({ size: 128, extension: "png" }),
			memberCount: guild.memberCount,
			expiraEm: rec.expiraEm,
			modulos,
		});
	}
	return out.sort((a, b) => a.name.localeCompare(b.name));
}

async function buildMe(req) {
	const guilds = await accessibleGuilds(req.app.locals.client, req.access);
	return {
		user: req.user,
		isOwner: req.access.isOwner,
		staff: !!req.access.hasAccess,
		groups: req.access.groups.map(({ id, name, color }) => ({ id, name, color })),
		guilds,
	};
}

module.exports = { buildMe, accessibleGuilds };
