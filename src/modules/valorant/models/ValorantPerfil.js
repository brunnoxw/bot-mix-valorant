const { Schema, model } = require("mongoose");

const ESTILOS = ["classico", "vitrine", "minimal"];

const ValorantPerfilSchema = new Schema(
	{
		userId: { type: String, required: true, unique: true, match: /^\d{17,20}$/ },
		estilo: { type: String, enum: ESTILOS, default: "classico" },
		esconderTag: { type: Boolean, default: false },
		card: {
			type: new Schema(
				{
					tipo: { type: String, enum: ["jogo", "imagem"], default: "jogo" },
					uuid: { type: String, default: null },
					hash: { type: String, default: null },
					nome: { type: String, default: "" },
				},
				{ _id: false }
			),
			default: null,
		},
	},
	{ timestamps: true }
);

module.exports = model("ValorantPerfil", ValorantPerfilSchema);
module.exports.ESTILOS = ESTILOS;
