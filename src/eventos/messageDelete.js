const { Events } = require("discord.js");
const { listModules } = require("../modules");

module.exports = {
	name: Events.MessageDelete,
	async execute(client, message) {
		if (!message.guildId) return;
		const info = { guildId: message.guildId, channelId: message.channelId, ids: [message.id] };
		for (const mod of listModules()) await mod.onMessageDelete?.(client, info);
	},
};
