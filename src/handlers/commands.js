const fs = require("node:fs");
const path = require("node:path");
const { Collection, REST, Routes } = require("discord.js");
const { env } = require("../config/env");
const { listModules } = require("../modules");
const { enabledModules, isGuildActive } = require("../services/guilds");
const { createLogger, highlight } = require("../utils/logger");

const log = createLogger("COMANDOS");
const CORE_DIR = path.join(__dirname, "..", "comandos", "slash");
const rest = new REST({ version: "10" }).setToken(env.TOKEN);

function loadDir(client, dir, modulo) {
	if (!fs.existsSync(dir)) return;
	for (const entry of fs.readdirSync(dir)) {
		const full = path.join(dir, entry);
		if (fs.statSync(full).isDirectory()) {
			loadDir(client, full, modulo);
			continue;
		}
		if (!entry.endsWith(".js")) continue;
		const cmd = require(full);
		if (!cmd?.data?.name || typeof cmd.execute !== "function") {
			log.warn(`${path.relative(process.cwd(), full)} ignorado (faltando data/execute).`);
			continue;
		}
		cmd.modulo = modulo;
		client.commands.set(cmd.data.name, cmd);
	}
}

function loadCommands(client) {
	client.commands = new Collection();
	client.cooldowns = new Collection();
	loadDir(client, CORE_DIR, null);
	for (const mod of listModules()) if (mod.commandsDir) loadDir(client, mod.commandsDir, mod.manifest.slug);
	log.ok(`${client.commands.size} comandos carregados.`);
}

async function commandsFor(client, guildId) {
	if (!(await isGuildActive(guildId))) return [];
	const mods = await enabledModules(guildId);
	return client.commands.filter((c) => c.modulo === null || mods.includes(c.modulo)).map((c) => c.data.toJSON());
}

async function syncGuildCommands(client, guildId) {
	try {
		const body = await commandsFor(client, guildId);
		await rest.put(Routes.applicationGuildCommands(env.BOT_ID, guildId), { body });
		log.verbose(`${body.length} comandos sincronizados em ${guildId}`);
		return body.length;
	} catch (e) {
		log.error(`Falha ao sincronizar comandos em ${guildId}: ${e.message}`);
		return -1;
	}
}

async function syncAllCommands(client) {
	await rest.put(Routes.applicationCommands(env.BOT_ID), { body: [] }).catch(() => {});
	let ok = 0;
	for (const guildId of client.guilds.cache.keys()) if ((await syncGuildCommands(client, guildId)) >= 0) ok++;
	log.ok(`Comandos sincronizados em ${highlight(`${ok}/${client.guilds.cache.size}`)} servidores.`);
}

module.exports = { loadCommands, syncGuildCommands, syncAllCommands };
