const { Events, MessageFlags, Collection } = require("discord.js");
const { env } = require("../config/env");
const { getEmoji } = require("../utils/cache");
const { getSettings } = require("../services/settings");
const { isGuildActive, isModuleEnabled } = require("../services/guilds");
const { createLogger } = require("../utils/logger");
const { comandoAntigo, existeNaVersaoAtual } = require("../handlers/commands");

const log = createLogger("INTERACTION");
const OWNERS = new Set(env.OWNER_IDS);

async function replyError(interaction, content) {
	if (!interaction.isRepliable()) return;
	const payload = { content, flags: MessageFlags.Ephemeral };
	try {
		if (interaction.deferred || interaction.replied) await interaction.followUp(payload);
		else await interaction.reply(payload);
	} catch {
	}
}

async function guard(interaction, cmd) {
	if (!interaction.inGuild()) return `${getEmoji("erro")} Use os comandos dentro de um servidor.`;
	const settings = await getSettings();
	if (settings.manutencao?.ativa && !OWNERS.has(interaction.user.id)) {
		return `${getEmoji("config")} ${settings.manutencao.mensagem}`;
	}
	if (!(await isGuildActive(interaction.guildId))) {
		return `${getEmoji("lock")} O bot não está ativo neste servidor.`;
	}
	if (cmd.modulo && !(await isModuleEnabled(interaction.guildId, cmd.modulo))) {
		return `${getEmoji("lock")} Este sistema não está ligado neste servidor.`;
	}
	return null;
}

function checkCooldown(client, cmd, userId) {
	if (!cmd.cooldown) return null;
	if (!client.cooldowns.has(cmd.data.name)) client.cooldowns.set(cmd.data.name, new Collection());
	const stamps = client.cooldowns.get(cmd.data.name);
	const until = stamps.get(userId);
	if (until && until > Date.now()) {
		return `${getEmoji("relogio")} Aguarde <t:${Math.ceil(until / 1000)}:R> para usar \`/${cmd.data.name}\` de novo.`;
	}
	stamps.set(userId, Date.now() + cmd.cooldown * 1000);
	setTimeout(() => stamps.delete(userId), cmd.cooldown * 1000).unref();
	return null;
}

module.exports = {
	name: Events.InteractionCreate,
	async execute(client, interaction) {
		if (interaction.isAutocomplete()) {
			const cmd = client.commands.get(interaction.commandName);
			if (cmd?.autocomplete && !(await guard(interaction, cmd))) {
				await cmd.autocomplete(interaction, client).catch(() => {});
			}
			return;
		}

		let cmd;
		let run;
		if (interaction.isChatInputCommand()) {
			cmd = client.commands.get(interaction.commandName);
			if (!cmd || !existeNaVersaoAtual(cmd, interaction)) {
				return replyError(interaction, `${getEmoji("info")} ${comandoAntigo(client, interaction)}`);
			}
			run = () => cmd.execute(interaction, client);
		} else if (interaction.isMessageComponent() || interaction.isModalSubmit()) {
			cmd = client.commands.get(interaction.customId.split(":")[0]);
			if (!cmd?.component) return;
			run = () => cmd.component(interaction, client);
		}
		if (!cmd || !run) return;

		try {
			const blocked = await guard(interaction, cmd);
			if (blocked) return replyError(interaction, blocked);
			if (interaction.isChatInputCommand()) {
				const cd = checkCooldown(client, cmd, interaction.user.id);
				if (cd) return replyError(interaction, cd);
			}
			await run();
		} catch (e) {
			log.error(`Erro em ${cmd.data.name}:`, e);
			await replyError(interaction, `${getEmoji("erro")} Ocorreu um erro ao executar isso.`);
		}
	},
};
