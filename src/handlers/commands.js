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

const RENOMEADOS = {
	"valorant perfil": "/perfil valorant",
	"valorant ranking": "/ranking valorant",
};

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
		if (client.commands.has(cmd.data.name)) log.warn(`Comando /${cmd.data.name} duplicado: ${path.relative(process.cwd(), full)} substitui o anterior.`);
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

function normalizarOpcao(o) {
	return {
		type: o.type,
		name: o.name,
		description: o.description ?? "",
		required: !!o.required,
		autocomplete: !!o.autocomplete,
		choices: (o.choices ?? []).map((c) => ({ name: c.name, value: c.value })),
		channel_types: [...(o.channel_types ?? [])].sort(),
		min_value: o.min_value ?? null,
		max_value: o.max_value ?? null,
		min_length: o.min_length ?? null,
		max_length: o.max_length ?? null,
		options: (o.options ?? []).map(normalizarOpcao),
	};
}

/** Forma comparável de um comando (ignora id, versão e campos que o Discord preenche sozinho). */
function normalizar(c) {
	return JSON.stringify({
		type: c.type ?? 1,
		name: c.name,
		description: c.description ?? "",
		default_member_permissions: c.default_member_permissions ?? null,
		contexts: c.contexts ? [...c.contexts].sort() : null,
		nsfw: !!c.nsfw,
		options: (c.options ?? []).map(normalizarOpcao),
	});
}

/** O que muda entre o que está no Discord e o que deveria estar. */
function diferencas(atuais, desejados) {
	const porNome = new Map(atuais.map((c) => [`${c.type ?? 1}:${c.name}`, c]));
	const novos = [];
	const alterados = [];
	for (const d of desejados) {
		const a = porNome.get(`${d.type ?? 1}:${d.name}`);
		if (!a) novos.push(d.name);
		else if (normalizar(a) !== normalizar(d)) alterados.push(d.name);
		porNome.delete(`${d.type ?? 1}:${d.name}`);
	}
	const removidos = [...porNome.values()].map((c) => c.name);
	return { novos, alterados, removidos, mudou: novos.length + alterados.length + removidos.length > 0 };
}

const filas = new Map();
/** Uma sincronização por servidor de cada vez (boot, liberar servidor e comando antigo podem coincidir). */
function emFila(guildId, fn) {
	const anterior = filas.get(guildId) ?? Promise.resolve();
	const atual = anterior.catch(() => {}).then(fn);
	filas.set(guildId, atual);
	atual.finally(() => filas.get(guildId) === atual && filas.delete(guildId)).catch(() => {});
	return atual;
}

/**
 * Deixa os comandos do servidor iguais aos do bot. Só envia ao Discord se algo mudou.
 * @returns {Promise<number>} quantidade de comandos no servidor, ou -1 se falhou
 */
function syncGuildCommands(client, guildId, { forcar = false } = {}) {
	return emFila(guildId, async () => {
		try {
			const desejados = await commandsFor(client, guildId);
			const atuais = await rest.get(Routes.applicationGuildCommands(env.BOT_ID, guildId));
			const d = diferencas(Array.isArray(atuais) ? atuais : [], desejados);
			if (!d.mudou && !forcar) {
				log.verbose(`Comandos de ${guildId} já estão em dia (${desejados.length}).`);
				return desejados.length;
			}
			await rest.put(Routes.applicationGuildCommands(env.BOT_ID, guildId), { body: desejados });
			const partes = [
				d.novos.length && `+${d.novos.map((n) => `/${n}`).join(" +")}`,
				d.removidos.length && `-${d.removidos.map((n) => `/${n}`).join(" -")}`,
				d.alterados.length && `~${d.alterados.map((n) => `/${n}`).join(" ~")}`,
			].filter(Boolean);
			const nome = client.guilds.cache.get(guildId)?.name ?? guildId;
			log.ok(`Comandos atualizados em ${highlight(nome)}: ${partes.join("  ") || "reenviados"}`);
			return desejados.length;
		} catch (e) {
			log.error(`Falha ao sincronizar comandos em ${guildId}: ${e.message}`);
			return -1;
		}
	});
}

async function limparGlobais() {
	try {
		const globais = await rest.get(Routes.applicationCommands(env.BOT_ID));
		if (Array.isArray(globais) && globais.length) {
			await rest.put(Routes.applicationCommands(env.BOT_ID), { body: [] });
			log.ok(`${globais.length} comando(s) global(is) antigo(s) removido(s) (o bot usa comandos por servidor).`);
		}
	} catch (e) {
		log.warn(`Não foi possível conferir os comandos globais: ${e.message}`);
	}
}

async function syncAllCommands(client) {
	await limparGlobais();
	let ok = 0;
	for (const guildId of client.guilds.cache.keys()) if ((await syncGuildCommands(client, guildId)) >= 0) ok++;
	log.ok(`Comandos conferidos em ${highlight(`${ok}/${client.guilds.cache.size}`)} servidores.`);
}

const ultimaResync = new Map();
/**
 * Alguém usou um comando que não existe mais (o Discord guarda a lista em cache por um tempo).
 * Devolve o aviso para o usuário e ressincroniza aquele servidor (no máximo 1 vez por minuto).
 */
function comandoAntigo(client, interaction) {
	const sub = interaction.options?.getSubcommand?.(false);
	const chave = sub ? `${interaction.commandName} ${sub}` : interaction.commandName;
	const novo = RENOMEADOS[chave];
	const agora = Date.now();
	if (interaction.guildId && agora - (ultimaResync.get(interaction.guildId) ?? 0) > 60_000) {
		ultimaResync.set(interaction.guildId, agora);
		syncGuildCommands(client, interaction.guildId).catch(() => {});
	}
	return novo
		? `Esse comando mudou de lugar: agora é **${novo}**. Se ele ainda não aparecer, recarregue o Discord (Ctrl+R).`
		: "Esse comando não existe mais. A lista de comandos foi atualizada: recarregue o Discord (Ctrl+R) para ver os novos.";
}

/** O comando/subcomando que chegou existe na versão atual do bot? */
function existeNaVersaoAtual(cmd, interaction) {
	const opcoes = cmd.data.toJSON().options ?? [];
	const temSubs = opcoes.some((o) => o.type === 1 || o.type === 2);
	if (!temSubs) return true;
	const grupo = interaction.options.getSubcommandGroup(false);
	const sub = interaction.options.getSubcommand(false);
	if (!sub) return false;
	const lista = grupo ? (opcoes.find((o) => o.type === 2 && o.name === grupo)?.options ?? []) : opcoes;
	return lista.some((o) => o.type === 1 && o.name === sub);
}

module.exports = { loadCommands, syncGuildCommands, syncAllCommands, comandoAntigo, existeNaVersaoAtual, diferencas, normalizar, RENOMEADOS, _rest: rest };
