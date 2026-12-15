const { Schema, model } = require("mongoose");

const GuildSchema = new Schema(
	{
		guildId: { type: String, required: true, unique: true, match: /^\d{17,20}$/ },
		nome: { type: String, default: "" },
		icone: { type: String, default: null },
		donoId: { type: String, default: null },
		membros: { type: Number, default: 0 },

		presente: { type: Boolean, default: true },
		entrouEm: { type: Date, default: Date.now },
		saiuEm: { type: Date, default: null },

		status: {
			type: String,
			enum: ["pendente", "ativo", "expirado", "suspenso"],
			default: "pendente",
			index: true,
		},
		autorizadoEm: { type: Date, default: null },
		autorizadoPor: { type: String, default: null },
		expiraEm: { type: Date, default: null, index: true },
		notas: { type: String, default: "", maxlength: 500 },

		modulos: { type: Map, of: Boolean, default: () => new Map() },
	},
	{ timestamps: true }
);

module.exports = model("Guild", GuildSchema);
