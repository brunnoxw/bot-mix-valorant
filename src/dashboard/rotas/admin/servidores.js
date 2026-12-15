const { Router } = require("express");
const { z } = require("zod");
const { OAuth2Scopes, PermissionFlagsBits } = require("discord.js");
const Guild = require("../../../database/models/Guild");
const AccessGroup = require("../../../database/models/AccessGroup");
const { env } = require("../../../config/env");
const { listModules, getModule } = require("../../../modules");
const { effectiveStatus, toPlain, invalidateGuild } = require("../../../services/guilds");
const { getSettings } = require("../../../services/settings");
const { syncGuildCommands } = require("../../../handlers/commands");
const { audit } = require("../../services/audit");

const router = Router();
const DAY = 864e5;

function serialize(rec, client) {
	const live = client.guilds.cache.get(rec.guildId);
	const status = effectiveStatus(rec);
	return {
		id: rec.guildId,
		name: live?.name ?? rec.nome,
		icon: live?.iconURL({ size: 128, extension: "png" }) ?? rec.icone,
		memberCount: live?.memberCount ?? rec.membros,
		ownerId: rec.donoId,
		presente: !!live,
		status,
		entrouEm: rec.entrouEm,
		autorizadoEm: rec.autorizadoEm,
		autorizadoPor: rec.autorizadoPor,
		expiraEm: rec.expiraEm,
		diasRestantes: rec.expiraEm && status === "ativo" ? Math.max(0, Math.ceil((new Date(rec.expiraEm) - Date.now()) / DAY)) : null,
		notas: rec.notas,
		modulos: rec.modulos ?? {},
	};
}

router.get("/servidores", async (req, res) => {
	const client = req.app.locals.client;
	const recs = (await Guild.find().sort({ presente: -1, nome: 1 }).lean()).map(toPlain);
	const rows = recs.map((r) => serialize(r, client));
	const order = { pendente: 0, expirado: 1, ativo: 2, suspenso: 3 };
	rows.sort((a, b) => Number(b.presente) - Number(a.presente) || order[a.status] - order[b.status] || a.name.localeCompare(b.name));
	res.json({ servidores: rows, modulos: listModules().map((m) => m.manifest) });
});

router.get("/servidores/convite", (_req, res) => {
	const client = _req.app.locals.client;
	const url = client.generateInvite?.({
		scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands],
		permissions: [
			PermissionFlagsBits.ViewChannel,
			PermissionFlagsBits.SendMessages,
			PermissionFlagsBits.EmbedLinks,
			PermissionFlagsBits.AttachFiles,
			PermissionFlagsBits.UseExternalEmojis,
			PermissionFlagsBits.ManageChannels,
			PermissionFlagsBits.MoveMembers,
			PermissionFlagsBits.Connect,
		],
	});
	res.json({ url: url ?? `https://discord.com/oauth2/authorize?client_id=${env.BOT_ID}&scope=bot+applications.commands` });
});

router.get("/servidores/:guildId", async (req, res) => {
	const rec = toPlain(await Guild.findOne({ guildId: req.params.guildId }).lean());
	if (!rec) return res.status(404).json({ error: "nao_encontrado", message: "Servidor não encontrado." });
	const grupos = await AccessGroup.find({ $or: [{ guildIds: rec.guildId }, { guildIds: { $size: 0 } }] }, { name: 1, color: 1, members: 1, guildIds: 1, permissions: 1 }).lean();
	res.json({
		servidor: serialize(rec, req.app.locals.client),
		modulos: listModules().map((m) => m.manifest),
		grupos: grupos.map((g) => ({ id: String(g._id), name: g.name, color: g.color, membros: g.members.length, global: !g.guildIds.length, permissions: g.permissions })),
	});
});

const patchSchema = z
	.object({
		acao: z.enum(["autorizar", "renovar", "suspender", "reativar"]).optional(),
		dias: z.number().int().min(0).max(3650).optional(),
		notas: z.string().max(500).optional(),
		modulos: z.record(z.string(), z.boolean()).optional(),
	})
	.strict();

router.patch("/servidores/:guildId", async (req, res) => {
	const parsed = patchSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: "dados_invalidos", message: parsed.error.issues[0]?.message });
	const rec = toPlain(await Guild.findOne({ guildId: req.params.guildId }).lean());
	if (!rec) return res.status(404).json({ error: "nao_encontrado", message: "Servidor não encontrado." });

	const { acao, notas, modulos } = parsed.data;
	const $set = {};
	const settings = await getSettings();
	const dias = parsed.data.dias ?? settings.servidores?.diasPadrao ?? 30;

	if (acao === "autorizar" || acao === "reativar") {
		Object.assign($set, {
			status: "ativo",
			autorizadoEm: new Date(),
			autorizadoPor: req.user.id,
			expiraEm: dias > 0 ? new Date(Date.now() + dias * DAY) : null,
		});
	} else if (acao === "renovar") {
		const base = rec.expiraEm && new Date(rec.expiraEm) > new Date() ? new Date(rec.expiraEm).getTime() : Date.now();
		Object.assign($set, { status: "ativo", expiraEm: dias > 0 ? new Date(base + dias * DAY) : null });
	} else if (acao === "suspender") {
		$set.status = "suspenso";
	}
	if (notas !== undefined) $set.notas = notas;
	if (modulos) {
		for (const [slug, on] of Object.entries(modulos)) {
			if (!getModule(slug)) return res.status(400).json({ error: "modulo_invalido", message: `Módulo "${slug}" não existe.` });
			$set[`modulos.${slug}`] = on;
		}
	}
	if (!Object.keys($set).length) return res.status(400).json({ error: "nada_para_salvar" });

	const updated = toPlain(await Guild.findOneAndUpdate({ guildId: rec.guildId }, { $set }, { returnDocument: "after", lean: true }));
	invalidateGuild(rec.guildId);
	const client = req.app.locals.client;
	if (client.guilds.cache.has(rec.guildId)) await syncGuildCommands(client, rec.guildId);
	audit(req, acao ? `guild.${acao}` : "guild.update", { guildId: rec.guildId, target: rec.nome, details: { ...parsed.data, dias } });
	res.json({ servidor: serialize(updated, client) });
});

router.post("/servidores/:guildId/sair", async (req, res) => {
	const guild = req.app.locals.client.guilds.cache.get(req.params.guildId);
	if (!guild) return res.status(404).json({ error: "nao_encontrado", message: "O bot não está nesse servidor." });
	await guild.leave();
	await Guild.updateOne({ guildId: guild.id }, { $set: { presente: false, saiuEm: new Date(), status: "suspenso" } });
	invalidateGuild(guild.id);
	audit(req, "guild.leave", { guildId: guild.id, target: guild.name });
	res.json({ ok: true });
});

module.exports = router;
