const { Events } = require("discord.js");
const { env } = require("../config/env");
const cache = require("../utils/cache");
const Guild = require("../database/models/Guild");
const { syncApplicationEmojis } = require("../handlers/emojis");
const { syncAllCommands } = require("../handlers/commands");
const { upsertFromDiscord } = require("../services/guilds");
const { getSettings } = require("../services/settings");
const { applyPresence } = require("../services/presence");
const { startJobs } = require("../jobs");
const { listModules } = require("../modules");
const { createLogger, highlight } = require("../utils/logger");

const log = createLogger("BOT");

module.exports = {
	name: Events.ClientReady,
	once: true,
	async execute(client) {
		log.ok(`Online como ${highlight(client.user.tag)} em ${client.guilds.cache.size} servidor(es).`);

		if (client.user.id !== env.BOT_ID) {
			log.error("BOT_ID da env não corresponde ao bot da TOKEN. Corrija e reinicie.");
			process.exit(1);
		}
		await client.application.fetch();
		if (client.application.botPublic) {
			log.warn("O bot está PÚBLICO. Desmarque 'Public Bot' no Developer Portal para só você poder adicioná-lo.");
		}

		for (const guild of client.guilds.cache.values()) await upsertFromDiscord(guild);
		await Guild.updateMany(
			{ guildId: { $nin: [...client.guilds.cache.keys()] }, presente: true },
			{ $set: { presente: false, saiuEm: new Date() } }
		);

		applyPresence(client, await getSettings());

		if (env.ENVIAR_EMOJIS_APP) {
			await syncApplicationEmojis(client).catch((e) => log.error("Sync de emojis falhou:", e.message));
		}
		await cache.buildEmojiCache().catch((e) => log.error("Cache de emojis falhou:", e.message));

		await syncAllCommands(client);
		startJobs(client);

		for (const mod of listModules()) {
			await Promise.resolve(mod.onReady?.(client)).catch((e) => log.error(`onReady de ${mod.manifest.slug} falhou:`, e.message));
		}
	},
};
