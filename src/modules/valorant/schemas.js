const { z } = require("zod");

const eloSchema = z
	.object({
		inicial: z.number().int().min(0).max(10000),
		k: z.number().int().min(1).max(200),
		pesoAcs: z.boolean(),
		acsMin: z.number().min(0.1).max(1),
		acsMax: z.number().min(1).max(3),
		bonusMvp: z.number().int().min(0).max(50),
		bonusSequencia: z.number().int().min(0).max(50),
		sequenciaMinima: z.number().int().min(2).max(10),
		pesoPlacar: z.boolean(),
		minimoVinculados: z.number().int().min(1).max(10),
	})
	.partial()
	.strict();

const rankingSchema = z.object({ minimoPartidas: z.number().int().min(0).max(100) }).partial().strict();

function toSet(data) {
	const $set = {};
	for (const group of ["elo", "ranking"]) {
		for (const [k, v] of Object.entries(data[group] ?? {})) $set[`${group}.${k}`] = v;
	}
	return $set;
}

module.exports = { eloSchema, rankingSchema, toSet };
