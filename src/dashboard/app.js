const path = require("node:path");
const http = require("node:http");
const express = require("express");
const cookieParser = require("cookie-parser");
const { env } = require("../config/env");
const { createLogger, highlight } = require("../utils/logger");
const { securityHeaders, originCheck, noStore, limiters } = require("./middlewares/security");
const { authenticate, requireOwner, loadGuild, requireModuleEnabled } = require("./middlewares/auth");
const { listModules } = require("../modules");
const { EMOJIS_DIR } = require("../handlers/emojis");

const log = createLogger("PAINEL");
const FRONTEND_DIR = path.join(__dirname, "frontend");

function loadNext(httpServer) {
	const next = require(require.resolve("next", { paths: [FRONTEND_DIR] }));
	return next({ dev: !env.isProd, dir: FRONTEND_DIR, hostname: "localhost", port: env.PORT, httpServer });
}

module.exports = async function startDashboard(client) {
	const app = express();
	app.disable("x-powered-by");
	app.set("trust proxy", 1);
	app.locals.client = client;

	const server = http.createServer(app);
	const nextApp = env.SERVE_FRONTEND ? loadNext(server) : null;
	const handle = nextApp?.getRequestHandler();
	if (nextApp) await nextApp.prepare();

	app.use(securityHeaders);
	if (handle) app.use((req, res, next) => (req.path.startsWith("/_next/") ? handle(req, res) : next()));
	app.get("/emojis-bot/:arquivo", (req, res, next) => {
		const m = /^([a-zA-Z0-9_]{2,32})\.png$/.exec(req.params.arquivo);
		if (!m) return next();
		res.sendFile(`${m[1]}.png`, { root: EMOJIS_DIR, maxAge: "1h" }, (err) => err && !res.headersSent && res.status(404).end());
	});
	app.use(cookieParser(env.COOKIE_SECRET));
	app.use(authenticate);

	app.use("/auth", noStore);
	app.post("/auth/logout", originCheck);
	app.use(require("./rotas/auth"));

	app.use("/api", noStore, limiters.api, originCheck, express.json({ limit: "100kb" }));
	app.use(require("./rotas/guilds"));
	for (const mod of listModules()) {
		if (mod.publicRouter) app.use(`/api/publico/${mod.manifest.slug}`, mod.publicRouter());
	}
	for (const mod of listModules()) {
		if (!mod.router) continue;
		const base = `/api/guilds/:guildId/${mod.manifest.slug}`;
		app.use(base, loadGuild, requireModuleEnabled(mod.manifest.slug), mod.router());
	}

	app.use("/api/admin", requireOwner);
	for (const r of ["geral", "servidores", "acessos", "emojis", "avatar", "configuracoes", "vips"]) {
		app.use("/api/admin", require(`./rotas/admin/${r}`));
	}
	for (const mod of listModules()) {
		if (mod.adminRouter) app.use(`/api/admin/${mod.manifest.slug}`, mod.adminRouter());
	}
	app.use("/api", (_req, res) => res.status(404).json({ error: "nao_encontrado" }));

	app.use((req, res, next) => {
		const under = (p) => req.path === p || req.path.startsWith(`${p}/`);
		if (under("/perfil") && !req.user) return res.redirect("/auth/discord?volta=/perfil");
		if (!under("/dashboard") && !under("/admin")) return next();
		if (!req.user) return res.redirect("/?erro=sessao");
		if (!req.access.hasAccess) return res.redirect("/perfil");
		if (under("/admin") && !req.access.isOwner) return res.redirect("/dashboard");
		next();
	});

	if (handle) app.use((req, res) => handle(req, res));
	else app.use((_req, res) => res.status(404).json({ error: "nao_encontrado" }));

	app.use((err, req, res, _next) => {
		log.error(`${req.method} ${req.path}:`, err);
		if (res.headersSent) return;
		const status = err.status ?? err.statusCode ?? 500;
		res.status(status).json({
			error: status === 500 ? "erro_interno" : (err.type ?? "erro"),
			message: status === 500 ? "Erro interno no servidor." : err.message,
		});
	});

	await new Promise((resolve) => server.listen(env.PORT, "0.0.0.0", resolve));
	const destination = env.SERVE_FRONTEND
		? `Painel em ${highlight(env.PUBLIC_URL)}`
		: `API do painel na porta ${env.PORT} (frontend em ${highlight(env.PUBLIC_URL)})`;
	log.ok(`${destination}${env.isProd ? "" : " (modo dev)"}`);
	return server;
};
