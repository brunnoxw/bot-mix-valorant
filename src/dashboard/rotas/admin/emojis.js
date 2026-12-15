const fs = require("node:fs");
const path = require("node:path");
const { Router } = require("express");
const multer = require("multer");
const cache = require("../../../utils/cache");
const { EMOJIS_DIR, NAME_RE, MAX_BYTES, registrarEnvio } = require("../../../handlers/emojis");
const { limiters } = require("../../middlewares/security");
const { audit } = require("../../services/audit");
const { createLogger } = require("../../../utils/logger");

const log = createLogger("EMOJIS");
const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1, fields: 4, fieldSize: 1024 } });

function detectImage(buf) {
	if (buf.length < 12) return null;
	if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ".png";
	if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
	const head = buf.subarray(0, 6).toString("ascii");
	if (head === "GIF87a" || head === "GIF89a") return ".gif";
	if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return ".webp";
	return null;
}

const readyClient = (req, res) => {
	const client = req.app.locals.client;
	if (client.isReady()) return client;
	res.status(503).json({ error: "bot_offline", message: "O bot ainda não está pronto." });
	return null;
};

router.get("/emojis", (_req, res) => {
	res.json({ emojis: cache.listEmojis(), stats: cache.getCacheStats().emojis });
});

router.post("/emojis/refresh", limiters.discord, async (req, res) => {
	if (!readyClient(req, res)) return;
	await cache.buildEmojiCache();
	res.json({ emojis: cache.listEmojis(), stats: cache.getCacheStats().emojis });
});

router.post(
	"/emojis",
	limiters.discord,
	(req, res, next) =>
		upload.single("file")(req, res, (err) => {
			if (!err) return next();
			res.status(400).json({ error: "upload_invalido", message: err.code === "LIMIT_FILE_SIZE" ? "O arquivo passa de 256 KB." : "Upload inválido." });
		}),
	async (req, res) => {
		const client = readyClient(req, res);
		if (!client) return;
		const name = String(req.body?.name ?? "").trim();
		if (!NAME_RE.test(name)) return res.status(400).json({ error: "nome_invalido", message: "Use letras, números e _ (2 a 32)." });
		if (!req.file?.buffer) return res.status(400).json({ error: "arquivo_obrigatorio", message: "Envie uma imagem." });
		const ext = detectImage(req.file.buffer);
		if (!ext) return res.status(400).json({ error: "formato_invalido", message: "Use PNG, JPG, GIF ou WEBP." });
		if (client.application.emojis.cache.some((e) => e.name === name)) {
			return res.status(409).json({ error: "duplicado", message: `Já existe um emoji chamado "${name}".` });
		}
		try {
			const created = await client.application.emojis.create({ name, attachment: req.file.buffer });
			try {
				fs.mkdirSync(EMOJIS_DIR, { recursive: true });
				fs.writeFileSync(path.join(EMOJIS_DIR, `${name}${ext}`), req.file.buffer);
				registrarEnvio(name, req.file.buffer, created.id);
			} catch (e) {
				log.warn("Não foi possível salvar o emoji localmente:", e.message);
			}
			await cache.buildEmojiCache();
			audit(req, "emoji.create", { target: name, details: { id: created.id } });
			res.status(201).json({ emoji: cache.listEmojis().find((e) => e.id === created.id) });
		} catch (e) {
			if (e.code === 30008 || e.code === 30018) return res.status(400).json({ error: "limite", message: "Limite de emojis da aplicação atingido." });
			if (e.status === 429) return res.status(429).json({ error: "rate_limit", message: "Rate limit do Discord. Aguarde." });
			if (e.code === 50035) return res.status(400).json({ error: "discord_rejeitou", message: "O Discord rejeitou a imagem." });
			log.error("Erro ao criar emoji:", e);
			res.status(500).json({ error: "erro_interno", message: "Erro ao criar emoji." });
		}
	}
);

router.delete("/emojis/:emojiId", limiters.discord, async (req, res) => {
	const client = readyClient(req, res);
	if (!client) return;
	if (!/^\d{17,20}$/.test(req.params.emojiId)) return res.status(400).json({ error: "id_invalido" });
	const emoji = client.application.emojis.cache.get(req.params.emojiId);
	if (!emoji) return res.status(404).json({ error: "nao_encontrado", message: "Emoji não encontrado." });
	await emoji.delete();
	for (const ext of [".png", ".jpg", ".jpeg", ".gif", ".webp"]) {
		const file = path.join(EMOJIS_DIR, `${emoji.name}${ext}`);
		if (fs.existsSync(file)) fs.rmSync(file);
	}
	await cache.buildEmojiCache();
	audit(req, "emoji.delete", { target: emoji.name, details: { id: emoji.id } });
	res.json({ ok: true });
});

module.exports = router;
