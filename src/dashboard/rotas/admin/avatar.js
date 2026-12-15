const { Router } = require("express");
const multer = require("multer");
const { limiters } = require("../../middlewares/security");
const { audit } = require("../../services/audit");

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });

function imageType(buf) {
	if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
	if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
	const head = buf.subarray(0, 6).toString("ascii");
	if (head === "GIF87a" || head === "GIF89a") return "image/gif";
	if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
	return null;
}

const uploadFile = (req, res, next) => upload.single("file")(req, res, (err) => {
	if (!err) return next();
	res.status(400).json({ error: "upload_invalido", message: err.code === "LIMIT_FILE_SIZE" ? "A imagem deve ter no máximo 8 MB." : "Não foi possível enviar a imagem." });
});

async function atualizar(req, res, campo) {
	const client = req.app.locals.client;
	if (!client.isReady()) return res.status(503).json({ error: "bot_offline", message: "O bot ainda não está pronto." });
	if (!req.file?.buffer) return res.status(400).json({ error: "arquivo_obrigatorio", message: "Selecione uma imagem." });
	const contentType = imageType(req.file.buffer);
	if (!contentType) return res.status(400).json({ error: "formato_invalido", message: "Use uma imagem PNG, JPG, GIF ou WEBP válida." });
	try {
		await client.user[campo === "avatar" ? "setAvatar" : "setBanner"](`data:${contentType};base64,${req.file.buffer.toString("base64")}`);
		const imagem = client.user[campo === "avatar" ? "displayAvatarURL" : "bannerURL"]({ size: 512 });
		audit(req, `bot.${campo}.update`, { target: client.user.tag });
		res.json({ [campo]: imagem });
	} catch (e) {
		if (e.status === 429) return res.status(429).json({ error: "rate_limit", message: "O Discord limitou a troca de avatar. Aguarde e tente de novo." });
		if (e.code === 50035) return res.status(400).json({ error: "discord_rejeitou", message: "O Discord rejeitou a imagem. Tente outra imagem menor ou em PNG." });
		res.status(502).json({ error: "discord_indisponivel", message: "Não foi possível atualizar o avatar no Discord agora." });
	}
}

router.post("/avatar", limiters.discord, uploadFile, (req, res) => atualizar(req, res, "avatar"));
router.post("/banner", limiters.discord, uploadFile, (req, res) => atualizar(req, res, "banner"));

module.exports = router;
