const { Schema, model } = require("mongoose");

const SeasonSchema = new Schema(
	{
		guildId: { type: String, required: true },
		numero: { type: Number, required: true },
		nome: { type: String, required: true },
		iniciadaEm: Date,
		encerradaEm: { type: Date, default: Date.now },
		encerradaPor: String,
		partidas: { type: Number, default: 0 },
		classificacao: [
			{
				_id: false,
				posicao: Number,
				userId: String,
				username: String,
				riot: String,
				elo: Number,
				partidas: Number,
				vitorias: Number,
				kd: Number,
				acs: Number,
			},
		],
	},
	{ timestamps: true }
);

SeasonSchema.index({ guildId: 1, numero: -1 }, { unique: true });

module.exports = model("ValorantSeason", SeasonSchema);
