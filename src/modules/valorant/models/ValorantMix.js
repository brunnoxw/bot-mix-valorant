const { Schema, model } = require("mongoose");

const MixSchema = new Schema(
	{
		guildId: { type: String, required: true },
		numero: { type: Number, required: true },
		channelId: { type: String, required: true },
		filaChannelId: { type: String, default: null },
		messageId: { type: String, default: null },
		status: {
			type: String,
			enum: ["lados", "mapa", "jogando", "resultado", "encerrado", "cancelado"],
			default: "lados",
			index: true,
		},
		tamanho: { type: Number, required: true },
		red: { type: [String], required: true },
		blue: { type: [String], required: true },
		balanceado: { type: Boolean, default: false },

		ladoRed: { type: String, enum: ["ataque", "defesa", null], default: null },
		ladosTrocados: { type: Boolean, default: false },

		modoMapa: { type: String, enum: ["capitaes", "votacao", "aleatorio"], required: true },
		pool: { type: [String], default: [] },
		bans: [{ _id: false, mapa: String, time: String, por: String }],
		vez: { type: String, enum: ["red", "blue", null], default: null },
		opcoesVoto: { type: [String], default: [] },
		votos: { type: Map, of: String, default: () => new Map() },
		votacaoAte: { type: Date, default: null },
		mapa: { type: String, default: null },

		calls: { red: { type: String, default: null }, blue: { type: String, default: null } },
		iniciadoEm: { type: Date, default: Date.now },
		jogoComecouEm: { type: Date, default: null },

		henrikMatchId: { type: String, default: null },
		riotRed: { type: String, enum: ["Red", "Blue"], default: "Red" },
		avisoResultado: { type: String, default: null },
		finalizadoPor: { type: String, default: null },
		finalizadoEm: { type: Date, default: null },
		vencedor: { type: String, enum: ["red", "blue", null], default: null },
		partidaId: { type: String, default: null },
		encerradoPor: { type: String, default: null },
		encerradoEm: { type: Date, default: null },
		criadoPor: { type: String, required: true },
	},
	{ timestamps: true }
);

MixSchema.index({ guildId: 1, numero: -1 }, { unique: true });
MixSchema.index({ guildId: 1, red: 1 });
MixSchema.index({ guildId: 1, blue: 1 });

module.exports = model("ValorantMix", MixSchema);
