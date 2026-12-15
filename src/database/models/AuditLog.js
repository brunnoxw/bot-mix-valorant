const { Schema, model } = require("mongoose");

const AuditLogSchema = new Schema(
	{
		userId: { type: String, required: true, index: true },
		username: { type: String, default: null },
		action: { type: String, required: true },
		guildId: { type: String, default: null, index: true },
		target: { type: String, default: null },
		details: { type: Schema.Types.Mixed, default: null },
		ip: { type: String, default: null },
	},
	{ timestamps: { createdAt: true, updatedAt: false } }
);

AuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

module.exports = model("AuditLog", AuditLogSchema);
