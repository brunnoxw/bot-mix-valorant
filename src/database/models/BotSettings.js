const { Schema, model } = require("mongoose");

const BotSettingsSchema = new Schema(
	{
		_id: { type: String, default: "global" },

		marca: {
			nome: { type: String, default: null, trim: true, maxlength: 40 },
			descricao: {
				type: String,
				default: "Gerencie os sistemas do bot nos seus servidores.",
				trim: true,
				maxlength: 160,
			},
		},

		corEmbed: { type: String, default: "#22C55E", match: /^#[0-9a-fA-F]{6}$/ },

		presenca: {
			status: { type: String, enum: ["online", "idle", "dnd", "invisible"], default: "online" },
			tipo: { type: String, enum: ["Playing", "Watching", "Listening", "Competing", "Custom"], default: "Custom" },
			texto: { type: String, default: "", trim: true, maxlength: 120 },
		},

		manutencao: {
			ativa: { type: Boolean, default: false },
			mensagem: { type: String, default: "Estamos em manutenção. Volte em instantes!", maxlength: 200 },
		},

		servidores: {
			diasPadrao: { type: Number, default: 30, min: 0, max: 3650 },
			sairPendentesHoras: { type: Number, default: 0, min: 0, max: 720 },
		},

		integracoes: {
			henrik: {
				apiKeyEnc: { type: String, default: null },
				regiaoPadrao: { type: String, enum: ["br", "latam", "na", "eu", "ap", "kr"], default: "br" },
			},
		},

		atualizadoPor: { type: String, default: null },
	},
	{ timestamps: true, minimize: false }
);

module.exports = model("BotSettings", BotSettingsSchema);
