const fs = require("node:fs");
const path = require("node:path");
const { createLogger } = require("../utils/logger");

const log = createLogger("EVENTOS");
const DIR = path.join(__dirname, "..", "eventos");

function loadEvents(client) {
	let count = 0;
	for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith(".js"))) {
		const ev = require(path.join(DIR, file));
		if (!ev?.name || typeof ev.execute !== "function") {
			log.warn(`${file} ignorado (faltando name/execute).`);
			continue;
		}
		const run = async (...args) => {
			try {
				await ev.execute(client, ...args);
			} catch (e) {
				log.error(`Erro no evento ${ev.name} (${file}):`, e);
			}
		};
		if (ev.once) client.once(ev.name, run);
		else client.on(ev.name, run);
		count++;
	}
	log.ok(`${count} eventos carregados.`);
}

module.exports = { loadEvents };
