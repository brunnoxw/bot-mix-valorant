const { Schema, model } = require("mongoose");

const ValorantBackgroundSchema = new Schema(
	{
		userId: { type: String, required: true, unique: true, match: /^\d{17,20}$/ },
		hash: { type: String, required: true },
		large: { type: Buffer, required: true },
		wide: { type: Buffer, required: true },
		origem: { type: String, default: "" },
		largura: Number,
		altura: Number,
	},
	{ timestamps: true }
);

module.exports = model("ValorantBackground", ValorantBackgroundSchema);
