const { Router } = require("express");
const { requireAuth, loadGuild } = require("../middlewares/auth");
const { accessibleGuilds } = require("../services/me");

const router = Router();

router.get("/api/guilds", requireAuth, async (req, res) => {
	res.json({ guilds: await accessibleGuilds(req.app.locals.client, req.access) });
});

router.get("/api/guilds/:guildId", loadGuild, async (req, res) => {
	const guilds = await accessibleGuilds(req.app.locals.client, req.access);
	const guild = guilds.find((g) => g.id === req.guild.id);
	if (!guild) return res.status(403).json({ error: "sem_permissao", message: "Você não tem acesso a este servidor." });
	res.json({ guild });
});

module.exports = router;
