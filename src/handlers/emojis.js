const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { createLogger, highlight } = require("../utils/logger");

const log = createLogger("EMOJIS");
const EMOJIS_DIR = path.join(__dirname, "..", "assets", "emojis");
const MANIFESTO = path.join(EMOJIS_DIR, ".sync.json");
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp" };
const NAME_RE = /^[a-zA-Z0-9_]{2,32}$/;
const MAX_BYTES = 256 * 1024;

const hashDe = (buf) => crypto.createHash("sha1").update(buf).digest("hex");

function lerManifesto() {
	try {
		return JSON.parse(fs.readFileSync(MANIFESTO, "utf8"));
	} catch {
		return {};
	}
}
function salvarManifesto(m) {
	try {
		fs.writeFileSync(MANIFESTO, `${JSON.stringify(m, null, "\t")}\n`);
	} catch (e) {
		log.warn("Não foi possível salvar .sync.json:", e.message);
	}
}
function registrarEnvio(name, buffer, id) {
	const m = lerManifesto();
	m[name] = { hash: hashDe(buffer), id };
	salvarManifesto(m);
}

function listLocalEmojis() {
	if (!fs.existsSync(EMOJIS_DIR)) return [];
	return fs
		.readdirSync(EMOJIS_DIR)
		.filter((f) => MIME[path.extname(f).toLowerCase()])
		.map((f) => ({ name: path.basename(f, path.extname(f)), file: path.join(EMOJIS_DIR, f) }));
}

async function syncApplicationEmojis(client) {
	const locais = listLocalEmojis();
	if (!locais.length) {
		log.info("Nenhum emoji em src/assets/emojis para sincronizar.");
		return;
	}
	const remotos = await client.application.emojis.fetch();
	const manifesto = lerManifesto();

	const tarefas = [];
	for (const { name, file } of locais) {
		if (!NAME_RE.test(name)) {
			log.warn(`${highlight(name)} ignorado: nome inválido (use a-z, 0-9 e _ , 2–32).`);
			continue;
		}
		const buffer = fs.readFileSync(file);
		if (buffer.length > MAX_BYTES) {
			log.warn(`${highlight(name)} ignorado: maior que 256 KB.`);
			continue;
		}
		const hash = hashDe(buffer);
		const remoto = remotos.find((r) => r.name === name);
		if (remoto && manifesto[name]?.hash === hash) continue;
		tarefas.push({ name, buffer, hash, remoto });
	}
	if (!tarefas.length) {
		salvarManifesto(manifesto);
		log.ok("Todos os emojis já estão sincronizados com a aplicação.");
		return;
	}

	let ok = 0;
	for (const [i, { name, buffer, hash, remoto }] of tarefas.entries()) {
		const tag = `[${i + 1}/${tarefas.length}]`;
		try {
			if (remoto) await remoto.delete();
			const criado = await client.application.emojis.create({ name, attachment: buffer });
			manifesto[name] = { hash, id: criado.id };
			ok++;
			log.ok(`${tag} Emoji ${highlight(name)} ${remoto ? "atualizado" : "enviado"}.`);
		} catch (e) {
			log.error(`${tag} Erro ao enviar ${highlight(name)}: ${e.message}`);
		}
	}
	salvarManifesto(manifesto);
	log.ok(`Sincronização finalizada: ${ok}/${tarefas.length} enviados ou atualizados.`);
}

function catalogoEmojis() {
	const { listEmojis, EMOJIS_INFO } = require("../utils/cache");
	const ordem = Object.keys(EMOJIS_INFO);
	const pos = (n) => (ordem.includes(n) ? ordem.indexOf(n) : ordem.length);
	const info = (n) => ({ grupo: EMOJIS_INFO[n]?.[0] ?? "Outros", label: EMOJIS_INFO[n]?.[1] ?? null });
	const enviados = listEmojis().map((e) => ({ name: e.name, id: e.id, animated: e.animated, formato: e.formato, url: e.url, enviado: true, ...info(e.name) }));
	const nomes = new Set(enviados.map((e) => e.name));
	const locais = listLocalEmojis()
		.filter((l) => NAME_RE.test(l.name) && !nomes.has(l.name) && path.extname(l.file).toLowerCase() === ".png")
		.map((l) => ({ name: l.name, id: "", animated: false, formato: `<:${l.name}:local>`, url: `/emojis-bot/${l.name}.png`, enviado: false, ...info(l.name) }));
	return [...enviados, ...locais].sort((a, b) => pos(a.name) - pos(b.name) || a.name.localeCompare(b.name));
}

module.exports = { syncApplicationEmojis, catalogoEmojis, registrarEnvio, EMOJIS_DIR, NAME_RE, MAX_BYTES };
