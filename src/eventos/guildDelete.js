const { Events } = require("discord.js");
const { upsertFromDiscord } = require("../services/guilds");

module.exports = {
	name: Events.GuildDelete,
	async execute(_client, guild) {
		if (!guild.available) return;
		await upsertFromDiscord(guild, { present: false });
	},
};
