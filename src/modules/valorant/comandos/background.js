const { SlashCommandBuilder, AttachmentBuilder, MessageFlags, InteractionContextType } = require("discord.js");
const perfil = require("../services/perfil");
const visuais = require("../services/visuais");
const players = require("../services/players");
const { getConfig } = require("../services/config");
const { responder } = require("../services/mix/respostas");
const vip = require("../../../services/vip");

const EPH = MessageFlags.Ephemeral;

module.exports = {
	cooldown: 4,
	data: new SlashCommandBuilder()
		.setName("background")
		.setDescription("VIP: troca o fundo do seu perfil (card do Valorant ou imagem própria).")
		.setContexts(InteractionContextType.Guild)
		.addSubcommand((s) =>
			s
				.setName("set")
				.setDescription("Escolhe um card do jogo (os do lobby / tela de carregamento).")
				.addStringOption((o) =>
					o.setName("card").setDescription("Nome do card (com sugestões) ou URL oficial da arte do card").setRequired(true).setAutocomplete(true).setMaxLength(200)
				)
		)
		.addSubcommand((s) =>
			s
				.setName("imagem")
				.setDescription("VIP: usa qualquer imagem como fundo (link direto ou arquivo).")
				.addStringOption((o) => o.setName("url").setDescription("Link direto da imagem (PNG, JPG, GIF ou WEBP)").setMaxLength(1000))
				.addAttachmentOption((o) => o.setName("arquivo").setDescription("Ou envie a imagem (até 8 MB)"))
		)
		.addSubcommand((s) => s.setName("remover").setDescription("Volta a usar o card equipado na sua conta Riot.")),

	async autocomplete(interaction) {
		const focused = interaction.options.getFocused();
		let list = [];
		try {
			list = await perfil.searchCards(/^https?:\/\//i.test(focused) ? "" : focused);
		} catch {
		}
		await interaction.respond(list.map((c) => ({ name: c.nome.slice(0, 100), value: c.uuid })));
	},

	async execute(interaction) {
		const sub = interaction.options.getSubcommand();
		const userId = interaction.user.id;
		const cfg = await getConfig(interaction.guildId);
		try {
			if (sub === "remover") {
				await perfil.setCard(userId, null);
				return responder(interaction, "background_removido", cfg);
			}

			if (!(await vip.isVip(userId))) return responder(interaction, "background_vip", cfg);
			let card;
			if (sub === "imagem") {
				const anexo = interaction.options.getAttachment("arquivo");
				const url = interaction.options.getString("url")?.trim();
				if (!anexo && !url) return responder(interaction, "erro_api", cfg, { erro: "Mande o **link** da imagem ou **anexe** o arquivo." });
				if (anexo && !/^image\/(png|jpe?g|gif|webp)$/i.test(anexo.contentType ?? "")) {
					return responder(interaction, "erro_api", cfg, { erro: "O arquivo precisa ser uma imagem PNG, JPG, GIF ou WEBP." });
				}
				if (anexo && anexo.size > 8 * 1024 * 1024) return responder(interaction, "erro_api", cfg, { erro: "A imagem passa de 8 MB." });
				await interaction.deferReply({ flags: EPH });
				card = await perfil.setImagem(userId, anexo?.url ?? url);
			} else {
				await interaction.deferReply({ flags: EPH });
				card = await perfil.resolveCard(interaction.options.getString("card", true));
				await perfil.setCard(userId, card);
			}

			const member = interaction.member;
			const fallback = { username: member.displayName, avatar: member.displayAvatarURL({ size: 256, extension: "png" }) };
			await players.ensurePlayer(interaction.guildId, userId, fallback);
			const png = await visuais.perfilPng({ guildId: interaction.guildId, userId, fallback });
			return responder(interaction, "background_ok", cfg, { card: card.nome }, { arquivo: png ? new AttachmentBuilder(png, { name: "perfil.png" }) : undefined });
		} catch (e) {
			if (!(e instanceof perfil.PerfilError)) throw e;
			return responder(interaction, "erro_api", cfg, { erro: e.message });
		}
	},
};
