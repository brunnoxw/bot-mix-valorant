const { Schema, model } = require("mongoose");
const { ELO_FIELDS, RANKING_FIELDS } = require("./ValorantConfig");

const ValorantPadraoSchema = new Schema(
	{
		_id: { type: String, default: "global" },
		elo: ELO_FIELDS(),
		ranking: RANKING_FIELDS(),
		cardPadrao: {
			uuid: { type: String, default: "9fb348bc-41a0-91ad-8a3e-818035c4e561" },
			nome: { type: String, default: "Card VALORANT" },
		},
		atualizadoPor: { type: String, default: null },
	},
	{ timestamps: true, minimize: false }
);

module.exports = model("ValorantPadrao", ValorantPadraoSchema);
