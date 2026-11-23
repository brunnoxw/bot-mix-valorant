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
				.setDescription("Perfil de Valorant: mix do servidor e histórico competitivo na Riot.")
				.addUserOption((o) => o.setName("jogador").setDescription("De quem? (padrão: você)"))
				.addStringOption((o) =>
					o
						.setName("ver")
						.setDescription("O que mostrar primeiro (dá para trocar pelos botões)")
						.addChoices({ name: "Mix do servidor", value: "mix" }, { name: "Histórico na Riot (competitivo)", value: "riot" })
				)
				.addBooleanOption((o) => o.setName("privado").setDescription("Mostrar só para você"))
		)
		.addSubcommand((s) => s.setName("privar").setDescription("Oculta a tag (#) da sua conta Riot em perfis, rankings e imagens."))
		.addSubcommand((s) => s.setName("mostrar").setDescription("Volta a mostrar a tag (#) da sua conta Riot.")),

	async execute(interaction) {
		const subcommand = interaction.options.getSubcommand();
		if (subcommand === "privar" || subcommand === "mostrar") {
			const esconder = subcommand === "privar";
			await require("../services/perfil").setEsconderTag(interaction.user.id, esconder);
			return interaction.reply({ content: esconder ? "Sua tag da Riot foi ocultada em perfis, rankings e imagens. Use `/perfil mostrar` para voltar a exibi-la." : "Sua tag da Riot voltou a aparecer em perfis, rankings e imagens.", flags: require("discord.js").MessageFlags.Ephemeral });
		}
		const user = interaction.options.getUser("jogador") ?? interaction.user;
		if (user.bot) return responder(interaction, "erro_api", await getConfig(interaction.guildId), { erro: "Bots não têm perfil no mix." });
		const publico = !interaction.options.getBoolean("privado");
		try {
			return await handlers.verPerfil(interaction, user.id, { publico, ver: interaction.options.getString("ver") ?? "mix" });
		} catch (e) {
			return handlers.falha(interaction, e);
		}
	},
};
