const { SlashCommandBuilder, InteractionContextType } = require("discord.js");
const handlers = require("../services/mix/handlers");

const ORDENS = [
	["ELO", "elo"],
	["K/D", "kd"],
	["ACS", "acs"],
	["Winrate", "winrate"],
	["HS%", "hs"],
	["Vitórias", "vitorias"],
	["MVPs", "mvps"],
	["Rank Riot", "rank"],
];

module.exports = {
	cooldown: 5,
	data: new SlashCommandBuilder()
		.setName("ranking")
		.setDescription("Mostra o ranking da temporada no canal.")
		.setContexts(InteractionContextType.Guild)
		.addSubcommand((s) =>
			s
				.setName("valorant")
				.setDescription("Top 10 do mix de Valorant nesta temporada.")
				.addStringOption((o) =>
					o
						.setName("ordem")
						.setDescription("Ordenar por (padrão: ELO)")
						.addChoices(...ORDENS.map(([name, value]) => ({ name, value })))
				)
				.addBooleanOption((o) => o.setName("privado").setDescription("Mostrar só para você"))
		),

	async execute(interaction) {
		const publico = !interaction.options.getBoolean("privado");
		try {
			return await handlers.verRanking(interaction, interaction.options.getString("ordem") ?? "elo", { publico });
		} catch (e) {
			return handlers.falha(interaction, e);
		}
	},
};
