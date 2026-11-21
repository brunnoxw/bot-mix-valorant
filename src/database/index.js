const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");
const { env } = require("../config/env");
const { createLogger, highlight } = require("../utils/logger");

const log = createLogger("DB");

function isLocalUri(uri) {
	const m = uri.match(/^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)/i);
	if (!m) return false;
	return m[1]
		.split(",")
		.every((h) => /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?$/i.test(h.trim()));
}
const resolvePath = (p) => (p ? (path.isAbsolute(p) ? p : path.join(env.ROOT, p)) : null);

function buildTlsOptions() {
	const caFile = resolvePath(env.DB_TLS_CA_FILE);
	const keyFile = resolvePath(env.DB_TLS_CERT_KEY_FILE);
	const caExists = !!caFile && fs.existsSync(caFile);
	const keyExists = !!keyFile && fs.existsSync(keyFile);
	const local = isLocalUri(env.MONGODB_URI);

	const withCerts = (opts) => {
		if (caExists) opts.tlsCAFile = caFile;
		if (keyExists) opts.tlsCertificateKeyFile = keyFile;
		if (env.DB_TLS_ALLOW_INVALID) opts.tlsAllowInvalidCertificates = true;
		return opts;
	};

	if (env.DB_TLS === "false") return { options: { tls: false }, mode: "desligado" };

	if (env.DB_TLS === "true") {
		const options = withCerts({ tls: true });
		return { options, mode: caExists || keyExists ? "forçado (com certificado)" : "forçado" };
	}

	if (caExists && !local) return { options: withCerts({ tls: true }), mode: "auto (certificado)" };
	if (!caExists && !local && !env.MONGODB_URI.startsWith("mongodb+srv://")) {
		log.warn(
			`Certificado ${highlight(env.DB_TLS_CA_FILE)} não encontrado — conexão remota sem TLS pode falhar.`,
			"Na Square Cloud baixe o cert no painel do banco e coloque em src/database/certs/."
		);
	}
	return { options: {}, mode: local ? "auto (local, sem TLS)" : "auto (driver)" };
}

const FRIENDLY = {
	8000: "Credenciais inválidas (usuário/senha na MONGODB_URI)",
	18: "Falha de autenticação (usuário/senha na MONGODB_URI)",
	ECONNREFUSED: "Conexão recusada (host/porta errados ou banco desligado)",
	ETIMEDOUT: "Tempo esgotado (host/porta ou firewall)",
	ENOTFOUND: "Host não encontrado (confira o endereço da MONGODB_URI)",
};

let tlsMode = "desconhecido";

async function connectDatabase() {
	const { options, mode } = buildTlsOptions();
	tlsMode = mode;
	mongoose.set("strictQuery", true);

	mongoose.connection.on("disconnected", () => log.warn("Conexão com o banco perdida."));
	mongoose.connection.on("reconnected", () => log.ok("Reconectado ao banco."));

	try {
		await mongoose.connect(env.MONGODB_URI, {
			...options,
			serverSelectionTimeoutMS: 10_000,
			maxPoolSize: 20,
		});
	} catch (e) {
		const reason = FRIENDLY[e.code] || FRIENDLY[e.cause?.code] || e.message;
		log.error(`Falha ao conectar no banco: ${highlight(reason)}`);
		if (options.tls) log.error(`TLS ativo (${mode}) — confira o certificado e a URI.`);
		process.exit(1);
	}

	loadModels();
	log.ok(`Banco conectado ${highlight(`[TLS: ${mode}]`)}`);
	return mongoose.connection;
}

function loadModels() {
	const dir = path.join(__dirname, "models");
	for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".js"))) {
		const model = require(path.join(dir, file));
		log.verbose(`Model ${highlight(model.modelName ?? file)} carregado.`);
	}
}

function getDatabaseStatus() {
	const states = ["desconectado", "conectado", "conectando", "desconectando"];
	return {
		state: states[mongoose.connection.readyState] ?? "desconhecido",
		connected: mongoose.connection.readyState === 1,
		tls: tlsMode,
		name: mongoose.connection.name || null,
	};
}

module.exports = { connectDatabase, getDatabaseStatus, buildTlsOptions };
