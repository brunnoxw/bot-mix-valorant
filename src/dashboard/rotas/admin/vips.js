const { Router } = require("express");
const { z } = require("zod");
const { Vip, VipLog } = require("../../../database/models/Vip");
const vip = require("../../../services/vip");
const { audit } = require("../../services/audit");

const router = Router();

async function usuarios(client, ids) {
	const out = {};
	await Promise.all(
		[...new Set(ids.filter(Boolean))].slice(0, 300).map(async (id) => {
			try {
				const u = client.users.cache.get(id) ?? (await client.users.fetch(id));
				out[id] = { id, nome: u.globalName ?? u.username, username: u.username, avatar: u.displayAvatarURL({ size: 64 }) };
			} catch {
				out[id] = { id, nome: id, username: null, avatar: null };
			}
		})
	);
	return out;
}

router.get("/vips", async (req, res) => {
	const [lista, logs] = await Promise.all([Vip.find().sort({ updatedAt: -1 }).lean(), VipLog.find().sort({ createdAt: -1 }).limit(100).lean()]);
	const users = await usuarios(req.app.locals.client, [...lista.flatMap((v) => [v.userId, v.concedidoPor]), ...logs.flatMap((l) => [l.userId, l.por])]);
	res.json({
		vips: lista.map((v) => ({ userId: v.userId, expiraEm: v.expiraEm, origem: v.origem, concedidoPor: v.concedidoPor, motivo: v.motivo, desde: v.createdAt })),
		logs: logs.map((l) => ({ id: String(l._id), userId: l.userId, acao: l.acao, origem: l.origem, por: l.por, dias: l.dias, expiraEm: l.expiraEm, motivo: l.motivo, em: l.createdAt })),
		users,
	});
});

const grantSchema = z
	.object({
		userId: z.string().regex(/^\d{17,20}$/, "ID do Discord inválido"),
		dias: z.number().int().min(1).max(3650).nullable(),
		origem: z.enum(["admin", "compra"]).default("admin"),
		motivo: z.string().trim().max(200).default(""),
	})
	.strict();

router.post("/vips", async (req, res) => {
	const parsed = grantSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: "dados_invalidos", message: parsed.error.issues[0]?.message ?? "Dados inválidos." });
	const doc = await vip.conceder({ ...parsed.data, por: req.user.id });
	audit(req, "vip.conceder", { target: parsed.data.userId, details: parsed.data });
	res.status(201).json({ vip: doc });
});

router.delete("/vips/:userId", async (req, res) => {
	if (!/^\d{17,20}$/.test(req.params.userId)) return res.status(400).json({ error: "id_invalido" });
	const motivo = String(req.query.motivo ?? "").slice(0, 200);
	const doc = await vip.remover({ userId: req.params.userId, por: req.user.id, motivo });
	if (!doc) return res.status(404).json({ error: "nao_encontrado", message: "Esse usuário não é VIP." });
	audit(req, "vip.remover", { target: req.params.userId });
	res.json({ ok: true });
});

module.exports = router;
