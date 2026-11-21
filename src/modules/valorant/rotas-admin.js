const { Router } = require("express");
const { z } = require("zod");
const ValorantConfig = require("./models/ValorantConfig");
const { getPadrao, updatePadrao } = require("./services/config");
const { eloSchema, rankingSchema, toSet } = require("./schemas");
const { audit } = require("../../dashboard/services/audit");

const router = Router();
const padraoSchema = z.object({ elo: eloSchema, ranking: rankingSchema }).partial().strict();

router.get("/padroes", async (_req, res) => {
	const [padrao, personalizados, total] = await Promise.all([
		getPadrao(),
		ValorantConfig.countDocuments({ pontosPersonalizados: true }),
		ValorantConfig.countDocuments(),
	]);
	res.json({ padrao, servidores: { total, personalizados, seguem: total - personalizados } });
});

router.put("/padroes", async (req, res) => {
	const parsed = padraoSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: "dados_invalidos", message: parsed.error.issues[0]?.message ?? "Dados inválidos." });
	const $set = toSet(parsed.data);
	if (!Object.keys($set).length) return res.status(400).json({ error: "nada_para_salvar" });
	const padrao = await updatePadrao($set, req.user.id);
	audit(req, "valorant.padrao.update", { target: "Padrão global", details: $set });
	res.json({ padrao });
});

const perfil = require("./services/perfil");
const { cardImage } = require("./services/assets");

router.get("/cards", async (req, res) => {
	try {
		const list = await perfil.searchCards(String(req.query.q ?? "").slice(0, 60));
		res.json({ cards: list.map((c) => ({ uuid: c.uuid, nome: c.nome, wide: cardImage(c.uuid, "wide"), large: cardImage(c.uuid, "large") })) });
	} catch (e) {
		res.status(502).json({ error: "cards", message: e.message });
	}
});

router.put("/card-padrao", async (req, res) => {
	const parsed = z.object({ uuid: z.string().regex(/^[0-9a-f-]{36}$/i) }).strict().safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: "dados_invalidos", message: "Card inválido." });
	const card = await perfil.resolveCard(parsed.data.uuid).catch(() => null);
	if (!card) return res.status(400).json({ error: "card", message: "Esse card não existe no Valorant." });
	const padrao = await updatePadrao({ "cardPadrao.uuid": card.uuid, "cardPadrao.nome": card.nome }, req.user.id);
	audit(req, "valorant.padrao.update", { target: "Background padrão", details: { card: card.nome } });
	res.json({ padrao });
});

module.exports = router;
