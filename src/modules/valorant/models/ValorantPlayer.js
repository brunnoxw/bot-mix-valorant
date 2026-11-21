const { Schema, model } = require("mongoose");

const RiotSchema = new Schema(
	{
		puuid: { type: String, required: true },
		nome: { type: String, required: true },
		tag: { type: String, required: true },
		regiao: { type: String, default: "br" },
		regiaoConferida: { type: Boolean, default: false },
		nivel: { type: Number, default: 0 },
		cardId: { type: String, default: null },
		tituloId: { type: String, default: null },
		vinculadoEm: { type: Date, default: Date.now },
		rank: {
			tier: { type: Number, default: 0 },
			tierNome: { type: String, default: "Sem rank" },
			rr: { type: Number, default: 0 },
			elo: { type: Number, default: 0 },
			ultimaMudanca: { type: Number, default: 0 },
			picoTier: { type: Number, default: 0 },
			picoTierNome: { type: String, default: null },
			picoTemporada: { type: String, default: null },
			atualizadoEm: { type: Date, default: null },
		},
	},
	{ _id: false }
);

const PlayerSchema = new Schema(
	{
		guildId: { type: String, required: true },
		userId: { type: String, required: true },
		username: { type: String, default: null },
		avatar: { type: String, default: null },

		riot: { type: RiotSchema, default: null },

		elo: { type: Number, default: 1000 },
		eloPico: { type: Number, default: 1000 },
		partidas: { type: Number, default: 0, min: 0 },
		vitorias: { type: Number, default: 0, min: 0 },
		derrotas: { type: Number, default: 0, min: 0 },
		sequencia: { type: Number, default: 0 },
		kills: { type: Number, default: 0, min: 0 },
		deaths: { type: Number, default: 0, min: 0 },
		assists: { type: Number, default: 0, min: 0 },
		score: { type: Number, default: 0, min: 0 },
		rounds: { type: Number, default: 0, min: 0 },
		headshots: { type: Number, default: 0, min: 0 },
		bodyshots: { type: Number, default: 0, min: 0 },
		legshots: { type: Number, default: 0, min: 0 },
		dano: { type: Number, default: 0, min: 0 },
		mvps: { type: Number, default: 0, min: 0 },
		ultimaPartida: { type: Date, default: null },
	},
	{ timestamps: true }
);

PlayerSchema.index({ guildId: 1, userId: 1 }, { unique: true });
PlayerSchema.index({ guildId: 1, "riot.puuid": 1 }, { unique: true, partialFilterExpression: { "riot.puuid": { $type: "string" } } });
PlayerSchema.index({ guildId: 1, elo: -1 });

module.exports = model("ValorantPlayer", PlayerSchema);
