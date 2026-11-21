const { Schema, model } = require("mongoose");

const QueueSchema = new Schema(
	{
		guildId: { type: String, required: true },
		channelId: { type: String, required: true },
		messageId: { type: String, default: null },
		tamanho: { type: Number, default: 5, min: 1, max: 5 },
		red: { type: [String], default: [] },
		blue: { type: [String], default: [] },
		criadoPor: { type: String, default: null },
	},
	{ timestamps: true }
);

QueueSchema.index({ guildId: 1, channelId: 1 }, { unique: true });

module.exports = model("ValorantQueue", QueueSchema);
