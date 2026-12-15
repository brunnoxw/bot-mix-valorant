const Guild = require("../database/models/Guild");
const { expireOverdue, invalidateGuild } = require("../services/guilds");
const { getSettings } = require("../services/settings");
const { syncGuildCommands } = require("../handlers/commands");
const { createLogger } = require("../utils/logger");

const log = createLogger("JOBS");
const INTERVAL = 60_000;

async function tick(client) {
	await require("../services/vip").expirarVencidos();
	const expirados = await expireOverdue();
	for (const id of expirados) await syncGuildCommands(client, id);

	const { servidores } = await getSettings();
	const horas = servidores?.sairPendentesHoras ?? 0;
	if (horas > 0) {
		const limite = new Date(Date.now() - horas * 3600_000);
		const antigos = await Guild.find({ status: "pendente", presente: true, entrouEm: { $lte: limite } }).lean();
		for (const g of antigos) {
			const guild = client.guilds.cache.get(g.guildId);
			if (!guild) continue;
			log.warn(`Saindo de ${g.nome} (${g.guildId}): pendente há mais de ${horas}h.`);
			await guild.leave().catch((e) => log.error("Falha ao sair:", e.message));
			invalidateGuild(g.guildId);
		}
	}
}

function startJobs(client) {
	const run = () => tick(client).catch((e) => log.error("Erro no job:", e));
	run();
	setInterval(run, INTERVAL).unref();
}

module.exports = { startJobs };
