const { SlashCommandBuilder, AttachmentBuilder, MessageFlags, InteractionContextType, ChannelType } = require("discord.js");
const players = require("../services/players");
const { getConfig } = require("../services/config");
const { HenrikError } = require("../services/henrik");
const visuais = require("../services/visuais");
const perfil = require("../services/perfil");
const engine = require("../services/mix/engine");
const handlers = require("../services/mix/handlers");
const { responder } = require("../services/mix/respostas");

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

const perfilDe = (member, user) => ({
	username: member?.displayName ?? user.globalName ?? user.username,
	avatar: (member ?? user).displayAvatarURL({ size: 256, extension: "png" }),
});

const friendly = (e) =>
	e instanceof HenrikError || e instanceof players.PlayerError || e instanceof engine.MixError || e instanceof perfil.PerfilError ? e.message : null;

module.exports = {
	cooldown: 4,
	data: new SlashCommandBuilder()
		.setName("valorant")
		.setDescription("Valorant: mix, conta Riot, perfil e ranking.")
		.setContexts(InteractionContextType.Guild)
		.addSubcommand((s) =>
			s
				.setName("painel")
				.setDescription("(Staff) Publica o painel da fila do mix.")
				.addChannelOption((o) => o.setName("canal").setDescription("Canal (padrão: canal da fila na config ou este)").addChannelTypes(ChannelType.GuildText))
		)
		.addSubcommand((s) =>
			s
				.setName("vincular")
				.setDescription("Vincula sua conta Riot (Nome#TAG).")
				.addStringOption((o) => o.setName("riot_id").setDescription("Ex.: Jogador#BR1").setRequired(true).setMaxLength(22))
		)
		.addSubcommand((s) => s.setName("desvincular").setDescription("Remove sua conta Riot vinculada."))
		.addSubcommand((s) => s.setName("atualizar").setDescription("Atualiza seu rank oficial pela HenrikDev."))
		.addSubcommand((s) =>
			s
				.setName("perfil")
				.setDescription("Seu card de perfil no mix.")
				.addUserOption((o) => o.setName("jogador").setDescription("Ver o perfil de outro jogador"))
		)
		.addSubcommand((s) =>
			s
				.setName("estilo")
				.setDescription("Escolhe o visual do seu card de perfil.")
				.addStringOption((o) =>
					o
						.setName("estilo")
						.setDescription("Visual do card")
						.setRequired(true)
						.addChoices(
							{ name: "Clássico — faixa com o card no topo", value: "classico" },
							{ name: "Vitrine — card do jogo em pé ao lado dos dados", value: "vitrine" },
							{ name: "Minimal — só o essencial, centralizado", value: "minimal" }
						)
				)
		)
		.addSubcommand((s) =>
			s
				.setName("ranking")
				.setDescription("Top 10 da temporada.")
				.addStringOption((o) =>
					o
						.setName("ordem")
						.setDescription("Ordenar por")
						.addChoices(...ORDENS.map(([name, value]) => ({ name, value })))
				)
		),

	async execute(interaction) {
		const sub = interaction.options.getSubcommand();
		const guildId = interaction.guildId;
		const cfg = await getConfig(guildId);
		try {
			if (sub === "painel") {
				if (!engine.isStaff(interaction.member, cfg)) return responder(interaction, "painel_sem_staff", cfg);
				await interaction.deferReply({ flags: MessageFlags.Ephemeral });
				const canal = interaction.options.getChannel("canal")?.id ?? cfg.canais.fila ?? interaction.channelId;
				await engine.publishQueue(interaction.client, guildId, canal, interaction.user.id);
				return responder(interaction, "painel_publicado", cfg, { canal: `<#${canal}>` });
			}

			if (sub === "vincular") {
				await interaction.deferReply({ flags: MessageFlags.Ephemeral });
				const p = await players.linkPlayer({
					guildId,
					userId: interaction.user.id,
					riotId: interaction.options.getString("riot_id", true),
					perfil: perfilDe(interaction.member, interaction.user),
				});
				return responder(interaction, "conta_vinculada", cfg, { riot: `${p.riot.nome}#${p.riot.tag}`, rank: p.riot.rank.tierNome });
			}

			if (sub === "desvincular") {
				await players.unlinkPlayer(guildId, interaction.user.id);
				return responder(interaction, "conta_desvinculada", cfg);
			}

			if (sub === "atualizar") {
				await interaction.deferReply({ flags: MessageFlags.Ephemeral });
				const p = await players.syncPlayer(guildId, interaction.user.id);
				return responder(interaction, "rank_atualizado", cfg, { rank: p.riot.rank.tierNome, rr: p.riot.rank.rr });
			}

			if (sub === "perfil") {
				const user = interaction.options.getUser("jogador") ?? interaction.user;
				return handlers.verPerfil(interaction, user.id);
			}

			if (sub === "estilo") {
				const estilo = interaction.options.getString("estilo", true);
				await interaction.deferReply({ flags: MessageFlags.Ephemeral });
				await perfil.setEstilo(interaction.user.id, estilo);
				const fallback = perfilDe(interaction.member, interaction.user);
				await players.ensurePlayer(guildId, interaction.user.id, fallback);
				const png = await visuais.perfilPng({ guildId, userId: interaction.user.id, fallback });
				return responder(interaction, "estilo_ok", cfg, { estilo: perfil.ESTILO_NOMES[estilo] }, { arquivo: png ? new AttachmentBuilder(png, { name: "perfil.png" }) : undefined });
			}

			if (sub === "ranking") {
				return handlers.verRanking(interaction, interaction.options.getString("ordem") ?? "elo", { publico: true });
			}
		} catch (e) {
			if (!friendly(e)) throw e;
			return handlers.falha(interaction, e);
		}
	},

	component: (interaction) => handlers.handleComponent(interaction),
};
