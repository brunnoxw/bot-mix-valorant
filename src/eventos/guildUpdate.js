const { Events } = require("discord.js");
const { upsertFromDiscord } = require("../services/guilds");

module.exports = {
	name: Events.GuildUpdate,
	async execute(_client, _old, guild) {
		await upsertFromDiscord(guild);
	},
};
