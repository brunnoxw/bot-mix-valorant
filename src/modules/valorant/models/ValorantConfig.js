const { Schema, model } = require("mongoose");

const MAPAS = [
	"Abyss",
	"Ascent",
	"Bind",
	"Breeze",
	"Corrode",
	"Fracture",
	"Haven",
	"Icebox",
	"Lotus",
	"Pearl",
	"Split",
	"Summit",
	"Sunset",
];
const ESTILOS_CANVAS = ["classico", "esports", "vidro", "tatico", "poster", "limpo"];
const REGIOES = ["br", "latam", "na", "eu", "ap", "kr"];

const ELO_FIELDS = () => ({
	inicial: { type: Number, default: 1000, min: 0, max: 10000 },
	k: { type: Number, default: 25, min: 1, max: 200 },
	pesoAcs: { type: Boolean, default: true },
	acsMin: { type: Number, default: 0.6, min: 0.1, max: 1 },
	acsMax: { type: Number, default: 1.4, min: 1, max: 3 },
	bonusMvp: { type: Number, default: 0, min: 0, max: 50 },
	bonusSequencia: { type: Number, default: 0, min: 0, max: 50 },
	sequenciaMinima: { type: Number, default: 3, min: 2, max: 10 },
	pesoPlacar: { type: Boolean, default: false },
	minimoVinculados: { type: Number, default: 6, min: 1, max: 10 },
});
const RANKING_FIELDS = () => ({
	minimoPartidas: { type: Number, default: 3, min: 0, max: 100 },
});

const snowflakeOrNull = () => ({ type: String, default: null, match: /^\d{17,20}$/ });

const ValorantConfigSchema = new Schema(
	{
		guildId: { type: String, required: true, unique: true, match: /^\d{17,20}$/ },

		corEmbed: { type: String, default: "#FF4655", match: /^#[0-9a-fA-F]{6}$/ },
		regiao: { type: String, enum: REGIOES, default: "br" },

		canais: {
			fila: snowflakeOrNull(),
			resultados: snowflakeOrNull(),
			partidas: snowflakeOrNull(),
			logs: snowflakeOrNull(),
			categoriaPartidas: snowflakeOrNull(),
			lobbyVoz: snowflakeOrNull(),
		},
		cargos: {
			jogador: snowflakeOrNull(),
			staff: snowflakeOrNull(),
			ping: snowflakeOrNull(),
		},

		mix: {
			jogadoresPorTime: { type: Number, default: 5, min: 2, max: 5 },
			modoSelecao: { type: String, enum: ["capitaes", "aleatorio", "balanceado"], default: "balanceado" },
			modoMapa: { type: String, enum: ["votacao", "aleatorio", "capitaes"], default: "votacao" },
			mapas: { type: [String], default: () => [...MAPAS], validate: (v) => v.length > 0 },
			tempoAceitarSeg: { type: Number, default: 60, min: 15, max: 600 },
			criarCanaisVoz: { type: Boolean, default: true },
			moverJogadores: { type: Boolean, default: true },
			pesoRank: { type: Number, default: 20, min: 0, max: 100 },
			quemInicia: { type: String, enum: ["jogadores", "staff"], default: "jogadores" },
		},

		pontosPersonalizados: { type: Boolean, default: false },
		elo: ELO_FIELDS(),
		ranking: RANKING_FIELDS(),
		rankingPublico: { type: Boolean, default: false },

		visual: {
			fila: { type: String, enum: ESTILOS_CANVAS, default: "classico" },
			veto: { type: String, enum: ESTILOS_CANVAS, default: "classico" },
			partida: { type: String, enum: ESTILOS_CANVAS, default: "classico" },
			resultado: { type: String, enum: ESTILOS_CANVAS, default: "classico" },
			entrada: { type: String, enum: ESTILOS_CANVAS, default: "classico" },
			ranking: { type: String, enum: ESTILOS_CANVAS, default: "classico" },
			perfil: { type: String, enum: ESTILOS_CANVAS, default: "classico" },
		},

		mensagens: { type: Schema.Types.Mixed, default: () => ({}) },
		textos: { type: Schema.Types.Mixed, default: () => ({}) },

		temporada: {
			numero: { type: Number, default: 1, min: 1 },
			nome: { type: String, default: "Temporada 1", maxlength: 40 },
			iniciadaEm: { type: Date, default: Date.now },
		},
	},
	{ timestamps: true, minimize: false }
);

const ValorantConfig = model("ValorantConfig", ValorantConfigSchema);
module.exports = ValorantConfig;
module.exports.MAPAS = MAPAS;
module.exports.REGIOES = REGIOES;
module.exports.ESTILOS_CANVAS = ESTILOS_CANVAS;
module.exports.ELO_FIELDS = ELO_FIELDS;
module.exports.RANKING_FIELDS = RANKING_FIELDS;
