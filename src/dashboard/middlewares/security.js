const helmet = require("helmet");
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const { env } = require("../../config/env");

const PUBLIC_ORIGIN = new URL(env.PUBLIC_URL).origin;

const securityHeaders = helmet({
	contentSecurityPolicy: false,
	crossOriginEmbedderPolicy: false,
	hsts: env.isProd ? { maxAge: 15552000, includeSubDomains: true } : false,
	referrerPolicy: { policy: "strict-origin-when-cross-origin" },
});

function originCheck(req, res, next) {
	if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
	let origin = req.get("origin");
	if (!origin && req.get("referer")) {
		try {
			origin = new URL(req.get("referer")).origin;
		} catch {
			origin = null;
		}
	}
	const sameHost = origin && origin === `${req.protocol}://${req.get("host")}`;
	if (origin === PUBLIC_ORIGIN || (!env.isProd && sameHost)) return next();
	return res.status(403).json({ error: "origem_invalida", message: "Requisição bloqueada (origem inválida)." });
}

function noStore(_req, res, next) {
	res.set("Cache-Control", "no-store, private");
	next();
}

const json429 = (message) => (req, res) =>
	res.status(429).json({
		error: "rate_limit",
		message,
		retryAfter: Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000),
	});

const limiters = {
	auth: rateLimit({
		windowMs: 15 * 60 * 1000,
		limit: 30,
		standardHeaders: "draft-8",
		legacyHeaders: false,
		handler: json429("Muitas tentativas de login. Aguarde alguns minutos."),
	}),
	api: rateLimit({
		windowMs: 60 * 1000,
		limit: 300,
		standardHeaders: "draft-8",
		legacyHeaders: false,
		handler: json429("Muitas requisições. Tente novamente em instantes."),
	}),
	discord: rateLimit({
		windowMs: 60 * 1000,
		limit: 20,
		standardHeaders: "draft-8",
		legacyHeaders: false,
		keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
		handler: json429("Limite de ações com o Discord atingido. Aguarde 1 minuto."),
	}),
	canvas: rateLimit({
		windowMs: 60 * 1000,
		limit: 60,
		standardHeaders: "draft-8",
		legacyHeaders: false,
		keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
		handler: json429("Muitas prévias seguidas. Aguarde alguns segundos."),
	}),
	busca: rateLimit({
		windowMs: 60 * 1000,
		limit: 90,
		standardHeaders: "draft-8",
		legacyHeaders: false,
		keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
		handler: json429("Muitas buscas seguidas. Aguarde alguns segundos."),
	}),
};

module.exports = { securityHeaders, originCheck, noStore, limiters, PUBLIC_ORIGIN };
