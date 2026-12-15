const { ActionRowBuilder, AttachmentBuilder, MessageFlags, ModalBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");
const engine = require("./engine");
const { renderTemplate } = require("./templates");
const { responder, montar, RESPOSTAS } = require("./respostas");
const { getConfig } = require("../config");
const players = require("../players");
const { HenrikError } = require("../henrik");
const ValorantPlayer = require("../../models/ValorantPlayer");
const visuais = require("../visuais");
const { tierName } = require("../assets");
const { createLogger } = require("../../../../utils/logger");
const { getEmoji, getEmojiData } = require("../../../../utils/cache");

const log = createLogger("MIX");
const EPH = MessageFlags.Ephemeral;
const V2 = MessageFlags.IsComponentsV2;

async function falha(interaction, e) {
	const cfg = await getConfig(interaction.guildId).catch(() => null);
	const publica = interaction.deferred && !interaction.replied && interaction.ephemeral === false;
	if (publica) await interaction.deleteReply().catch(() => {});
	const opts = publica ? { followUp: true } : {};
	if (e instanceof engine.MixError) {
		const key = e.texto && RESPOSTAS[e.texto] ? e.texto : "erro_api";
		return responder(interaction, key, cfg, key === "erro_api" ? { erro: e.message } : e.vars, opts);
	}
	if (e instanceof HenrikError || e instanceof players.PlayerError || e instanceof require("../perfil").PerfilError || e instanceof require("../riot").RiotError) return responder(interaction, "erro_api", cfg, { erro: e.message }, opts);
	log.error("Erro no mix:", e);
	return responder(interaction, "erro_generico", cfg, {}, opts);
}

function registerModal(entrarDepois) {
	return new ModalBuilder()
		.setCustomId(`valorant:q:regmodal:${entrarDepois ? 1 : 0}`)
		.setTitle("Vincular conta Riot")
		.addComponents(
			new ActionRowBuilder().addComponents(
				new TextInputBuilder()
					.setCustomId("riot")
					.setLabel("Riot ID (Nome#TAG)")
					.setPlaceholder("Ex.: Jogador#BR1")
					.setStyle(TextInputStyle.Short)
					.setRequired(true)
					.setMinLength(5)
					.setMaxLength(22)
			)
		);
}

async function entrada(interaction, r) {
	const vars = {
		time: engine.TEAM_NOME[r.team],
		pontos: r.player.elo,
		rank: tierName(r.player.riot?.rank?.tier ?? 0),
		capitao: r.capitao ? ` Você é o ${getEmoji("capitao")} **capitão**!` : "",
		vaga: r.vaga ? `${r.vaga}/${r.tamanho}` : "",
		na_fila: r.naFila ? `${r.naFila}/${r.total}` : "",
	};
	let arquivo;
	if (!r.already) {
		try {
			arquivo = new AttachmentBuilder(await engine.entradaPng(interaction.guild, interaction.member, r), { name: "entrada.png" });
		} catch (e) {
			log.warn(`Card de entrada falhou: ${e.message}`);
		}
	}
	return { vars, arquivo };
}

function botoesPerfil(alvo, dono, ver, temRiot) {
	const botao = (v, label, emoji) => ({
		type: 2,
		style: ver === v ? 1 : 2,
		label,
		emoji: getEmojiData(emoji),
		custom_id: `valorant:pf:${v}:${alvo}:${dono}`,
		disabled: ver === v || (v === "riot" && !temRiot),
	});
	return [{ type: 1, components: [botao("mix", "Mix do servidor", "mix"), botao("riot", temRiot ? "Histórico na Riot" : "Sem conta Riot", "trofeu")] }];
}

async function gerarPerfil(interaction, userId, ver) {
	const guildId = interaction.guildId;
	const member = interaction.member;
	const proprio = userId === member.id ? { username: member.displayName, avatar: member.displayAvatarURL({ size: 256, extension: "png" }) } : {};
	await players.ensurePlayer(guildId, userId, proprio);
	const doc = await ValorantPlayer.findOne({ guildId, userId }, { username: 1, "riot.puuid": 1 }).lean();
	const temRiot = !!doc?.riot?.puuid;
	const riot = ver === "riot";
	const png = riot ? await visuais.riotPng({ guildId, userId, fallback: proprio }) : await visuais.perfilPng({ guildId, userId, fallback: proprio });
	return {
		key: riot ? "perfil_riot" : "perfil",
		vars: { jogador: doc?.username ?? "" },
		arquivo: new AttachmentBuilder(png, { name: riot ? "riot.png" : "perfil.png" }),
		botoes: botoesPerfil(userId, interaction.user.id, ver, temRiot),
	};
}

async function verPerfil(interaction, userId = interaction.user.id, { publico = false, ver = "mix" } = {}) {
	await interaction.deferReply(publico ? {} : { flags: EPH });
	const cfg = await getConfig(interaction.guildId);
	const p = await gerarPerfil(interaction, userId, ver);
	return responder(interaction, p.key, cfg, p.vars, { arquivo: p.arquivo, botoes: p.botoes, efemera: !publico });
}

async function trocarPerfil(interaction, ver, alvo, dono) {
	if (interaction.user.id !== dono) {
		return interaction.reply({ content: `${getEmoji("info")} Só quem abriu esse perfil pode trocar a visão. Use **/perfil valorant** para abrir o seu.`, flags: EPH });
	}
	await interaction.deferUpdate();
	const original = interaction.message.components.map((row) => row.toJSON());
	const setDisabled = (components, loading) => components.map((c) => {
		if (c.type === 2 && String(c.custom_id ?? "").startsWith("valorant:pf:")) {
			return { ...c, disabled: loading, ...(loading && c.custom_id === interaction.customId ? { label: "Carregando..." } : {}) };
		}
		return c.components ? { ...c, components: setDisabled(c.components, loading) } : c;
	});
	await interaction.editReply({ components: setDisabled(original, true) });
	try {
		const cfg = await getConfig(interaction.guildId);
		const p = await gerarPerfil(interaction, alvo, ver === "riot" ? "riot" : "mix");
		const { flags, ...resto } = montar(p.key, cfg, p.vars, { arquivo: p.arquivo, botoes: p.botoes, interaction });
		return await interaction.editReply({ ...resto, ...(flags & V2 ? { flags: V2 } : {}), attachments: [] });
	} catch (e) {
		await interaction.editReply({ components: setDisabled(original, false) }).catch(() => {});
		throw e;
	}
}

async function verRanking(interaction, by = "elo", { publico = false } = {}) {
	await interaction.deferReply(publico ? {} : { flags: EPH });
	const cfg = await getConfig(interaction.guildId);
	const png = await visuais.rankingPng({ guildId: interaction.guildId, guildName: interaction.guild.name, by });
	const ordens = { elo: "ELO", kd: "K/D", acs: "ACS", winrate: "Winrate", hs: "HS%", vitorias: "Vitórias", mvps: "MVPs", rank: "Rank Riot" };
	return responder(interaction, "ranking", cfg, { ordem: ordens[by] ?? "ELO" }, { arquivo: new AttachmentBuilder(png, { name: "ranking.png" }), efemera: !publico });
}

async function verAjuda(interaction) {
	const cfg = await getConfig(interaction.guildId);
	const { components } = renderTemplate(
		"como_funciona",
		cfg,
		{
			servidor: interaction.guild.name,
			temporada: cfg.temporada.nome,
			formato: `${cfg.mix.jogadoresPorTime}v${cfg.mix.jogadoresPorTime}`,
			tamanho: cfg.mix.jogadoresPorTime,
			total_jogadores: cfg.mix.jogadoresPorTime * 2,
			regiao: String(cfg.regiao).toUpperCase(),
			cor: cfg.corEmbed,
			canal_fila: `<#${interaction.channelId}>`,
		},
		{
			actions: {
				"mix:register": { customId: "valorant:q:register" },
				"mix:profile": { customId: "valorant:q:profile" },
				"mix:ranking": { customId: "valorant:q:ranking" },
			},
		}
	);
	return interaction.reply({ components, flags: V2 | EPH, allowedMentions: { parse: [] } });
}

async function handleQueue(interaction, acaoBruta) {
	const { guildId, channelId, member, client } = interaction;
	const cfg = await getConfig(guildId);
	const staffOnly = () => {
		if (!engine.isStaff(member, cfg)) throw new engine.MixError("sem_permissao");
	};

	const acao = acaoBruta === "menu" ? interaction.values?.[0] : acaoBruta;

	switch (acao) {
		case "join": {
			const p = await ValorantPlayer.findOne({ guildId, userId: member.id }, { riot: 1 }).lean();
			if (!p?.riot?.puuid) return interaction.showModal(registerModal(true));
			await interaction.deferReply({ flags: EPH });
			const r = await engine.join(guildId, channelId, member);
			engine.refreshQueue(client, guildId, channelId);
			const { vars, arquivo } = await entrada(interaction, r);
			return responder(interaction, "entrou", cfg, vars, { arquivo });
		}
		case "switch": {
			await interaction.deferReply({ flags: EPH });
			const r = await engine.switchTeam(guildId, channelId, member.id);
			engine.refreshQueue(client, guildId, channelId);
			return responder(interaction, "trocou", cfg, { time: engine.TEAM_NOME[r.team] });
		}
		case "leave": {
			await interaction.deferReply({ flags: EPH });
			await engine.leave(guildId, channelId, member.id);
			engine.refreshQueue(client, guildId, channelId);
			return responder(interaction, "saiu", cfg);
		}
		case "start": {
			await interaction.deferReply({ flags: EPH });
			const mix = await engine.startMix(client, guildId, channelId, member);
			engine.refreshQueue(client, guildId, channelId);
			return responder(interaction, "mix_criado", cfg, { mix_numero: mix.numero, canal: `<#${mix.channelId}>` });
		}
		case "register":
			return interaction.showModal(registerModal(false));
		case "profile":
			return verPerfil(interaction);
		case "ranking":
			return verRanking(interaction);
		case "help":
			return verAjuda(interaction);
		case "balance": {
			staffOnly();
			await interaction.deferReply({ flags: EPH });
			const r = await engine.balanceQueue(guildId, channelId);
			engine.refreshQueue(client, guildId, channelId);
			return responder(interaction, "balanceado", cfg, { diferenca: r.diferenca, forca_a: r.forcaRed, forca_b: r.forcaBlue });
		}
		case "size": {
			staffOnly();
			const q = await engine.getQueue(guildId, channelId);
			const opcoes = [5, 4, 3, 2].map((n) => ({ label: `${n}v${n}`, value: String(n), description: `${n * 2} jogadores`, default: n === q.tamanho }));
			if (engine.isOwner(member.id)) opcoes.push({ label: "1v1 (teste)", value: "1", description: "Só dono · aceita personalizada de duelo, para testar", default: q.tamanho === 1 });
			const menu = new StringSelectMenuBuilder().setCustomId("valorant:q:size_set").setPlaceholder("Escolha o formato").addOptions(opcoes);
			const { content } = montar("tamanho_menu", cfg, {}, { interaction });
			return interaction.reply({ content, components: [new ActionRowBuilder().addComponents(menu)], flags: EPH });
		}
		case "size_set": {
			staffOnly();
			const t = await engine.setSize(guildId, channelId, Number(interaction.values?.[0]), { permitir1v1: engine.isOwner(member.id) });
			engine.refreshQueue(client, guildId, channelId);
			const aviso = t === 1 ? `\n-# ${getEmoji("teste")} Modo teste: aceita personalizada de duelo (Skirmish) e 1v1. Os pontos contam de verdade, então anule a partida no painel depois se quiser.` : "";
			const { content } = montar("tamanho_ok", cfg, { formato: `${t}v${t}`, aviso }, { interaction });
			return interaction.update({ content, components: [] });
		}
		case "clear": {
			staffOnly();
			await interaction.deferReply({ flags: EPH });
			await engine.clearQueue(guildId, channelId);
			engine.refreshQueue(client, guildId, channelId);
			return responder(interaction, "fila_limpa", cfg);
		}
		default:
			return responder(interaction, "erro_generico", cfg);
	}
}

async function handleRegisterModal(interaction, entrarDepois) {
	await interaction.deferReply({ flags: EPH });
	const { guildId, channelId, member, client } = interaction;
	const cfg = await getConfig(guildId);
	const p = await players.linkPlayer({
		guildId,
		userId: member.id,
		riotId: interaction.fields.getTextInputValue("riot"),
		perfil: { username: member.displayName, avatar: member.displayAvatarURL({ size: 256, extension: "png" }) },
	});
	await responder(interaction, "conta_vinculada", cfg, { riot: `${p.riot.nome}#${p.riot.tag}`, rank: p.riot.rank.tierNome });
	if (!entrarDepois) return;
	try {
		const r = await engine.join(guildId, channelId, member);
		engine.refreshQueue(client, guildId, channelId);
		const { vars, arquivo } = await entrada(interaction, r);
		return responder(interaction, "entrou", cfg, vars, { arquivo, followUp: true });
	} catch (e) {
		return falha(interaction, e);
	}
}

async function handleMix(interaction, acao, mixId) {
	const { member, client } = interaction;
	const [nome, arg] = acao.split(":");
	await interaction.deferUpdate();
	const cfg = () => getConfig(interaction.guildId);
	switch (nome) {
		case "side":
			return engine.chooseSide(client, mixId, member, arg);
		case "veto": {
			const r = await engine.vetoOrVote(client, mixId, member, interaction.values?.[0]);
			if (r.voto) await responder(interaction, "voto", await cfg(), { mapa: r.voto });
			return;
		}
		case "vote_end":
			return engine.endVote(client, mixId, member);
		case "swap":
			return engine.swapSides(client, mixId, member);
		case "finish":
			return engine.finish(client, mixId, member);
		case "retry":
		case "confirm": {
			const r = await engine.buscarAgora(client, mixId, member);
			if (r.cedo) await responder(interaction, "busca_cedo", await cfg(), { segundos: r.cedo });
			else if (r.ocupado) await responder(interaction, "busca_ocupada", await cfg());
			return;
		}
		case "back":
			return engine.backToGame(client, mixId, member);
		case "win":
			return engine.manualWin(client, mixId, member, arg === "blue" ? "blue" : "red");
		case "cancel":
			return engine.cancelMix(client, mixId, member);
		default:
			return responder(interaction, "erro_generico", await cfg());
	}
}

async function handleComponent(interaction) {
	const parts = interaction.customId.split(":");
	try {
		if (parts[1] === "q") {
			if (parts[2] === "regmodal") return await handleRegisterModal(interaction, parts[3] === "1");
			return await handleQueue(interaction, parts[2]);
		}
		if (parts[1] === "pf") return await trocarPerfil(interaction, parts[2], parts[3], parts[4]);
		if (parts[1] === "m") return await handleMix(interaction, parts.slice(2, -1).join(":"), parts.at(-1));
	} catch (e) {
		return falha(interaction, e);
	}
}

module.exports = { handleComponent, verPerfil, verRanking, falha };
