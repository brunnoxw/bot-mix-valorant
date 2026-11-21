const { Router } = require("express");
const { z } = require("zod");
const { getSettings, updateSettings, getHenrikKey } = require("../../../services/settings");
const { encrypt, mask, canEncrypt } = require("../../../services/crypto");
const { applyPresence } = require("../../../services/presence");
const henrik = require("../../../modules/valorant/services/henrik");
const { normalizeMmr } = require("../../../modules/valorant/services/players");
const { tierIcon, cardImage } = require("../../../modules/valorant/services/assets");
const { audit } = require("../../services/audit");
const { limiters } = require("../../middlewares/security");

const router = Router();

async function publicSettings() {
	const s = await getSettings();
	const { key, source } = await getHenrikKey();
	const { apiKeyEnc: _omit, ...henrikRest } = s.integracoes?.henrik ?? {};
	return {
		marca: s.marca,
		corEmbed: s.corEmbed,
		presenca: s.presenca,
		manutencao: s.manutencao,
		servidores: s.servidores,
		integracoes: {
			henrik: { ...henrikRest, chave: key ? mask(key) : null, origem: source, podeSalvar: canEncrypt() },
		},
		atualizadoEm: s.updatedAt,
		atualizadoPor: s.atualizadoPor,
	};
}

router.get("/configuracoes", async (_req, res) => {
	res.json(await publicSettings());
});

const schema = z
	.object({
		marca: z.object({ nome: z.string().trim().max(40).nullable(), descricao: z.string().trim().max(160) }).partial().strict(),
		corEmbed: z.string().regex(/^#[0-9a-fA-F]{6}$/),
		presenca: z
			.object({
				status: z.enum(["online", "idle", "dnd", "invisible"]),
				tipo: z.enum(["Playing", "Watching", "Listening", "Competing", "Custom"]),
				texto: z.string().trim().max(120),
			})
			.partial()
			.strict(),
		manutencao: z.object({ ativa: z.boolean(), mensagem: z.string().trim().min(1).max(200) }).partial().strict(),
		servidores: z
			.object({ diasPadrao: z.number().int().min(0).max(3650), sairPendentesHoras: z.number().int().min(0).max(720) })
			.partial()
			.strict(),
		integracoes: z
			.object({ henrik: z.object({ regiaoPadrao: z.enum(["br", "latam", "na", "eu", "ap", "kr"]) }).partial().strict() })
			.partial()
			.strict(),
	})
	.partial()
	.strict();

router.put("/configuracoes", async (req, res) => {
	const parsed = schema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: "dados_invalidos", message: parsed.error.issues[0]?.message });
	const $set = {};
	const flat = (obj, prefix = "") => {
		for (const [k, v] of Object.entries(obj)) {
			if (v && typeof v === "object" && !Array.isArray(v)) flat(v, `${prefix}${k}.`);
			else $set[`${prefix}${k}`] = v;
		}
	};
	flat(parsed.data);
	if ($set["marca.nome"] === "") $set["marca.nome"] = null;
	if (!Object.keys($set).length) return res.status(400).json({ error: "nada_para_salvar" });
	const s = await updateSettings($set, req.user.id);
	applyPresence(req.app.locals.client, s);
	audit(req, "settings.update", { details: $set });
	res.json(await publicSettings());
});

router.put("/integracoes/henrik/chave", async (req, res) => {
	const parsed = z.object({ chave: z.string().trim().min(10).max(200).nullable() }).strict().safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: "dados_invalidos", message: "Chave inválida." });
	const value = parsed.data.chave ? encrypt(parsed.data.chave) : null;
	await updateSettings({ "integracoes.henrik.apiKeyEnc": value }, req.user.id);
	henrik.clearCache();
	audit(req, value ? "henrik.key.set" : "henrik.key.remove");
	res.json(await publicSettings());
});

router.get("/integracoes/henrik/status", async (_req, res) => {
	res.json(await henrik.getStatus());
});

router.post("/integracoes/henrik/testar", limiters.discord, async (req, res) => {
	const riot = henrik.parseRiotId(req.body?.riotId);
	if (!riot) return res.status(400).json({ error: "dados_invalidos", message: "Use o formato Nome#TAG." });
	const t0 = Date.now();
	try {
		const acc = await henrik.getAccount(riot.name, riot.tag);
		let rank = null;
		try {
			rank = normalizeMmr(await henrik.getMmr(acc.region ?? "br", acc.puuid));
		} catch {
		}
		res.json({
			ok: true,
			ms: Date.now() - t0,
			conta: { nome: acc.name, tag: acc.tag, regiao: acc.region, nivel: acc.account_level, card: cardImage(acc.card, "wide") },
			rank: rank ? { ...rank, icone: tierIcon(rank.tier) } : null,
			status: await henrik.getStatus(),
		});
	} catch (e) {
		res.status(e.status && e.status < 600 ? e.status : 502).json({ ok: false, message: e.message, status: await henrik.getStatus() });
	}
});

module.exports = router;
