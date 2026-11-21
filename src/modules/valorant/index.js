const path = require("node:path");

module.exports = {
	manifest: {
		slug: "valorant",
		nome: "Valorant",
		descricao: "Mix de partidas personalizadas, ranking, estatísticas e contas Riot vinculadas.",
		icone: "crosshair",
		cor: "#FF4655",
		permissoes: [
			{ slug: "view", label: "Ver painel", descricao: "Estatísticas, ranking, jogadores e partidas." },
			{ slug: "players", label: "Gerenciar jogadores", descricao: "Vincular contas, sincronizar rank, editar ELO e resetar." },
			{ slug: "matches", label: "Gerenciar partidas", descricao: "Importar partidas da HenrikDev e anular resultados." },
			{ slug: "seasons", label: "Temporadas", descricao: "Encerrar a temporada e resetar o ranking." },
			{ slug: "config", label: "Configurações", descricao: "Canais, cargos, região, regras do mix e do ELO." },
		],
	},
	commandsDir: path.join(__dirname, "comandos"),
	router: () => require("./rotas"),
	adminRouter: () => require("./rotas-admin"),
	publicRouter: () => require("./rotas-publicas"),
	onReady: async (client) => {
		const engine = require("./services/mix/engine");
		await engine.conferirFilas(client);
		await engine.retomarBuscas(client);
		require("./services/players").corrigirRegioes();
	},
	onMessageDelete: (_client, { guildId, channelId, ids }) => require("./services/mix/engine").mensagensApagadas(guildId, channelId, ids),
	onChannelDelete: (_client, channel) => require("./services/mix/engine").canalApagado(channel.guildId, channel.id),
};
