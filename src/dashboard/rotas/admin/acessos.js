const { Router } = require("express");
const { z } = require("zod");
const { isValidObjectId } = require("mongoose");
const AccessGroup = require("../../../database/models/AccessGroup");
const Guild = require("../../../database/models/Guild");
const { getModuleCatalog } = require("../../../modules");
const { normalizePermissions } = require("../../config/permissions");
const { invalidateAccess, isOwner } = require("../../services/access");
const { audit } = require("../../services/audit");
const { limiters } = require("../../middlewares/security");

const router = Router();
const snowflake = z.string().regex(/^\d{17,20}$/, "ID do Discord inválido");
const groupSchema = z
	.object({
		name: z.string().trim().min(2, "Nome muito curto").max(40),
		description: z.string().trim().max(200).default(""),
		color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#22C55E"),
		permissions: z.array(z.string()).max(200).default([]),
		members: z.array(snowflake).max(500).default([]),
		guildIds: z.array(snowflake).max(200).default([]),
	})
	.strict();

async function resolveUsers(client, ids) {
	const out = {};
	await Promise.all(
		ids.slice(0, 300).map(async (id) => {
			try {
				const u = client.users.cache.get(id) ?? (await client.users.fetch(id));
				out[id] = { id, username: u.username, globalName: u.globalName, avatar: u.displayAvatarURL({ size: 64 }) };
			} catch {
				out[id] = { id, username: null, globalName: null, avatar: null };
			}
		})
	);
	return out;
}

const serialize = (g) => ({
	id: String(g._id),
	name: g.name,
	description: g.description,
	color: g.color,
	permissions: g.permissions,
	members: g.members,
	guildIds: g.guildIds,
	createdAt: g.createdAt,
	updatedAt: g.updatedAt,
});

function parse(req, res, partial) {
	const parsed = (partial ? groupSchema.partial() : groupSchema).safeParse(req.body);
	if (!parsed.success) {
		res.status(400).json({ error: "dados_invalidos", message: parsed.error.issues[0]?.message ?? "Dados inválidos." });
		return null;
	}
	const d = parsed.data;
	if (d.permissions) d.permissions = normalizePermissions(d.permissions);
	if (d.members) d.members = [...new Set(d.members)].filter((id) => !isOwner(id));
	if (d.guildIds) d.guildIds = [...new Set(d.guildIds)];
	return d;
}

router.get("/acessos/catalogo", async (_req, res) => {
	const guilds = await Guild.find({}, { guildId: 1, nome: 1, icone: 1, status: 1 }).sort({ nome: 1 }).lean();
	res.json({
		modulos: getModuleCatalog(),
		servidores: guilds.map((g) => ({ id: g.guildId, name: g.nome, icon: g.icone, status: g.status })),
	});
});

router.get("/acessos", async (req, res) => {
	const groups = await AccessGroup.find().sort({ name: 1 }).lean();
	const users = await resolveUsers(req.app.locals.client, [...new Set(groups.flatMap((g) => g.members))]);
	res.json({ groups: groups.map(serialize), users });
});

router.post("/acessos", async (req, res) => {
	const data = parse(req, res, false);
	if (!data) return;
	try {
		const g = await AccessGroup.create({ ...data, createdBy: req.user.id });
		invalidateAccess();
		audit(req, "access_group.create", { target: g.name, details: data });
		res.status(201).json({ group: serialize(g.toObject()) });
	} catch (e) {
		if (e.code === 11000) return res.status(409).json({ error: "duplicado", message: "Já existe um grupo com esse nome." });
		throw e;
	}
});

router.patch("/acessos/:id", async (req, res) => {
	if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: "id_invalido" });
	const data = parse(req, res, true);
	if (!data) return;
	try {
		const g = await AccessGroup.findByIdAndUpdate(req.params.id, { $set: { ...data, updatedBy: req.user.id } }, { returnDocument: "after", runValidators: true, lean: true });
		if (!g) return res.status(404).json({ error: "nao_encontrado" });
		invalidateAccess();
		audit(req, "access_group.update", { target: g.name, details: data });
		res.json({ group: serialize(g) });
	} catch (e) {
		if (e.code === 11000) return res.status(409).json({ error: "duplicado", message: "Já existe um grupo com esse nome." });
		throw e;
	}
});

router.delete("/acessos/:id", async (req, res) => {
	if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: "id_invalido" });
	const g = await AccessGroup.findByIdAndDelete(req.params.id).lean();
	if (!g) return res.status(404).json({ error: "nao_encontrado" });
	invalidateAccess();
	audit(req, "access_group.delete", { target: g.name });
	res.json({ ok: true });
});

router.get("/usuarios", limiters.busca, async (req, res) => {
	const q = String(req.query.q ?? "").trim().slice(0, 100);
	const todos = req.query.todos === "1";
	const client = req.app.locals.client;
	const out = new Map();
	const id = q.match(/^(?:<@!?)?(\d{17,20})>?$/)?.[1] ?? q.match(/(?:^|\D)(\d{17,20})(?:\D|$)/)?.[1];
	if (id) {
		const u = (await resolveUsers(client, [id]))[id];
		out.set(id, u.username ? { id, nome: u.globalName ?? u.username, username: u.username, avatar: u.avatar } : { id, nome: `ID ${id}`, username: null, avatar: null, extra: "conta não encontrada pelo bot" });
	} else if (q.length >= 2) {
		const guilds = [...client.guilds.cache.values()].slice(0, 10);
		await Promise.all(
			guilds.map(async (g) => {
				try {
					const found = await g.members.search({ query: q, limit: 10 });
					for (const m of found.values()) {
						if (m.user.bot || out.has(m.id)) continue;
						out.set(m.id, { id: m.id, nome: m.user.globalName ?? m.user.username, username: m.user.username, avatar: m.user.displayAvatarURL({ size: 64 }), extra: g.name });
					}
				} catch {
				}
			})
		);
	}
	res.json({ usuarios: [...out.values()].filter((u) => todos || !isOwner(u.id)).slice(0, 20) });
});

router.get("/usuarios/:userId", async (req, res) => {
	if (!/^\d{17,20}$/.test(req.params.userId)) return res.status(400).json({ error: "id_invalido" });
	const user = (await resolveUsers(req.app.locals.client, [req.params.userId]))[req.params.userId];
	if (!user.username) return res.status(404).json({ error: "nao_encontrado", message: "Usuário não encontrado." });
	res.json({ user });
});

module.exports = router;
