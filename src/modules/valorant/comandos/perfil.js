const { SlashCommandBuilder, InteractionContextType } = require("discord.js");
const { getConfig } = require("../services/config");
const handlers = require("../services/mix/handlers");
const { responder } = require("../services/mix/respostas");

module.exports = {
	cooldown: 5,
	data: new SlashCommandBuilder()
		.setName("perfil")
		.setDescription("Mostra o card de perfil de um jogador no canal.")
		.setContexts(InteractionContextType.Guild)
		.addSubcommand((s) =>
			s
				.setName("valorant")
				.setDescription("Perfil no mix de Valorant: rank, pontos, estatísticas e agentes.")
				.addUserOption((o) => o.setName("jogador").setDescription("De quem? (padrão: você)"))
				.addBooleanOption((o) => o.setName("privado").setDescription("Mostrar só para você"))
		),

	async execute(interaction) {
		const user = interaction.options.getUser("jogador") ?? interaction.user;
		if (user.bot) return responder(interaction, "erro_api", await getConfig(interaction.guildId), { erro: "Bots não têm perfil no mix." });
		const publico = !interaction.options.getBoolean("privado");
		try {
			return await handlers.verPerfil(interaction, user.id, { publico });
		} catch (e) {
			return handlers.falha(interaction, e);
		}
	},
};
