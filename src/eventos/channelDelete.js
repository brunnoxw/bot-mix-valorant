const { Events } = require("discord.js");
const { listModules } = require("../modules");

module.exports = {
	name: Events.ChannelDelete,
	async execute(client, channel) {
		if (!channel?.guildId) return;
		for (const mod of listModules()) await mod.onChannelDelete?.(client, channel);
	},
};
