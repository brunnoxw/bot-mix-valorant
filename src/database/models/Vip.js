const { Schema, model } = require("mongoose");

const ORIGENS = ["admin", "compra"];

const VipSchema = new Schema(
	{
		userId: { type: String, required: true, unique: true, match: /^\d{17,20}$/ },
		expiraEm: { type: Date, default: null },
		origem: { type: String, enum: ORIGENS, default: "admin" },
		concedidoPor: { type: String, default: null },
		motivo: { type: String, default: "", maxlength: 200 },
	},
	{ timestamps: true }
);

const VipLogSchema = new Schema(
	{
		userId: { type: String, required: true, index: true },
		acao: { type: String, enum: ["conceder", "renovar", "remover", "expirou"], required: true },
		origem: { type: String, enum: [...ORIGENS, "sistema"], default: "admin" },
		por: { type: String, default: null },
		dias: { type: Number, default: null },
		expiraEm: { type: Date, default: null },
		motivo: { type: String, default: "" },
	},
	{ timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = { Vip: model("Vip", VipSchema), VipLog: model("VipLog", VipLogSchema), ORIGENS };
