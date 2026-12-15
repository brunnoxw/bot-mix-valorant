const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const { getEmoji } = require("../../../utils/cache");

module.exports = {
	data: new SlashCommandBuilder().setName("ping").setDescription("Mostra a latência do bot."),
	cooldown: 3,
	async execute(interaction, client) {
		const sent = Date.now();
		await interaction.reply({ content: `${getEmoji("carregando")} Medindo...`, flags: MessageFlags.Ephemeral });
		await interaction.editReply(
			`${getEmoji("sucesso")} Pong! API: **${Date.now() - sent}ms** · WebSocket: **${client.ws.ping}ms**`
		);
	},
};
