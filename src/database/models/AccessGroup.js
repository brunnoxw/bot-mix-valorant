const { Schema, model } = require("mongoose");

const AccessGroupSchema = new Schema(
	{
		name: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
		description: { type: String, default: "", trim: true, maxlength: 200 },
		color: { type: String, default: "#22C55E", match: /^#[0-9a-fA-F]{6}$/ },
		permissions: { type: [String], default: [] },
		members: { type: [String], default: [], index: true },
		guildIds: { type: [String], default: [] },
		createdBy: { type: String, required: true },
		updatedBy: { type: String, default: null },
	},
	{ timestamps: true }
);

AccessGroupSchema.index({ name: 1 }, { unique: true, collation: { locale: "pt", strength: 2 } });

module.exports = model("AccessGroup", AccessGroupSchema);
