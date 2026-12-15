const { Events } = require("discord.js");
const { listModules } = require("../modules");

module.exports = {
	name: Events.MessageBulkDelete,
	async execute(client, messages, channel) {
		if (!channel?.guildId) return;
		const info = { guildId: channel.guildId, channelId: channel.id, ids: [...messages.keys()] };
		for (const mod of listModules()) await mod.onMessageDelete?.(client, info);
	},
};
