const { env } = require("./config/env");
const { createLogger, highlight } = require("./utils/logger");

const log = createLogger("BOT");
process.title = "bot-painel";

process.on("unhandledRejection", (reason) => log.error("Promise rejeitada não tratada:", reason));
process.on("uncaughtException", (error) => {
	const code = error?.code || error?.cause?.code || "";
	if (/^UND_ERR_(BODY_TIMEOUT|CONNECT_TIMEOUT|SOCKET)$/.test(code) || error?.message === "terminated") {
		log.warn(`Erro transiente de rede ignorado: ${code || error.message}`);
		return;
	}
	log.error("Exceção não tratada:", error);
});

const { Client, GatewayIntentBits, Options, Partials } = require("discord.js");
const { connectDatabase } = require("./database");
const { loadCommands } = require("./handlers/commands");
const { loadEvents } = require("./handlers/events");
const { registerFonts } = require("./utils/canvas/fonts");
const cache = require("./utils/cache");
const { setSettingsClient } = require("./services/settings");
const startDashboard = require("./dashboard/app");

async function main() {
	log.info(`Ambiente: ${highlight(env.NODE_ENV)} · env: ${highlight(env.envFile ?? "variáveis do sistema")}`);

	await connectDatabase();

	const client = new Client({
		intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMessages],
		partials: [Partials.GuildMember, Partials.Message],
		makeCache: Options.cacheWithLimits({ ...Options.DefaultMakeCacheSettings, MessageManager: 0 }),
		allowedMentions: { parse: ["users", "roles"], repliedUser: false },
	});

	cache.setClient(client);
	setSettingsClient(client);
	registerFonts();
	loadCommands(client);
	loadEvents(client);

	await startDashboard(client);
	await client.login(env.TOKEN);

	const shutdown = async (signal) => {
		log.warn(`${signal} recebido, desligando...`);
		await client.destroy().catch(() => {});
		await require("mongoose").disconnect().catch(() => {});
		process.exit(0);
	};
	process.once("SIGINT", shutdown);
	process.once("SIGTERM", shutdown);
}

main().catch((e) => {
	log.error("Falha fatal na inicialização:", e);
	process.exit(1);
});
