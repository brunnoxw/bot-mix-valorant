const { ActivityType } = require("discord.js");

function applyPresence(client, settings) {
	if (!client?.isReady?.()) return;
	const p = settings?.presenca ?? {};
	const texto = p.texto?.trim();
	client.user.setPresence({
		status: p.status ?? "online",
		activities: texto
			? [
					p.tipo === "Custom"
						? { name: "custom", state: texto, type: ActivityType.Custom }
						: { name: texto, type: ActivityType[p.tipo] ?? ActivityType.Playing },
				]
			: [],
	});
}

module.exports = { applyPresence };
