const { Schema, model } = require("mongoose");

const PlayerStatSchema = new Schema(
	{
		puuid: String,
		nome: String,
		tag: String,
		userId: { type: String, default: null },
		time: String,
		agente: { id: String, nome: String },
		tier: { type: Number, default: 0 },
		score: Number,
		acs: Number,
		kills: Number,
		deaths: Number,
		assists: Number,
		headshots: Number,
		bodyshots: Number,
		legshots: Number,
		dano: Number,
		mvp: { type: Boolean, default: false },
		eloAntes: { type: Number, default: null },
		eloDelta: { type: Number, default: 0 },
	},
	{ _id: false }
);

const MatchSchema = new Schema(
	{
		guildId: { type: String, required: true },
		matchId: { type: String, required: true },
		temporada: { type: Number, required: true },
		status: { type: String, enum: ["valida", "anulada"], default: "valida", index: true },

		mapa: { id: String, nome: String },
		modo: { type: String, default: "custom" },
		regiao: String,
		servidor: String,
		iniciadaEm: Date,
		duracaoMs: Number,
		rounds: Number,

		times: [
			{
				_id: false,
				id: String,
				venceu: Boolean,
				rounds: Number,
				eloMedio: Number,
			},
		],
		vencedor: { type: String, default: null },
		jogadores: [PlayerStatSchema],

		importadaPor: { type: String, required: true },
		anuladaPor: { type: String, default: null },
		anuladaEm: { type: Date, default: null },
	},
	{ timestamps: true }
);

MatchSchema.index({ guildId: 1, matchId: 1 }, { unique: true });
MatchSchema.index({ guildId: 1, temporada: 1, iniciadaEm: -1 });
MatchSchema.index({ guildId: 1, "jogadores.userId": 1 });

module.exports = model("ValorantMatch", MatchSchema);
