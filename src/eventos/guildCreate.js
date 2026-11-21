const { Events } = require("discord.js");
const { upsertFromDiscord, effectiveStatus } = require("../services/guilds");
const { syncGuildCommands } = require("../handlers/commands");
const { createLogger, highlight } = require("../utils/logger");

const log = createLogger("SERVIDORES");

module.exports = {
	name: Events.GuildCreate,
	async execute(client, guild) {
		const rec = await upsertFromDiscord(guild);
		const status = effectiveStatus(rec);
		log.info(`Entrou em ${highlight(guild.name)} (${guild.id}) — status: ${status}.`);
		await syncGuildCommands(client, guild.id);
	},
};
