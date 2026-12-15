const ValorantConfig = require("../models/ValorantConfig");
const ValorantPadrao = require("../models/ValorantPadrao");
const { getSettings } = require("../../../services/settings");

const TTL = 5 * 60_000;
const cache = new Map();
let padraoCache = null;

async function getPadrao() {
	if (padraoCache && Date.now() - padraoCache.at < TTL) return padraoCache.data;
	const doc = await ValorantPadrao.findOneAndUpdate(
		{ _id: "global" },
		{ $setOnInsert: { _id: "global" } },
		{ upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
	);
	const { elo, ranking, cardPadrao, updatedAt, atualizadoPor } = doc.toObject();
	const data = { elo, ranking, cardPadrao, updatedAt, atualizadoPor };
	padraoCache = { data, at: Date.now() };
	return data;
}

async function updatePadrao($set, userId) {
	await ValorantPadrao.findOneAndUpdate(
		{ _id: "global" },
		{ $set: { ...$set, atualizadoPor: userId ?? null }, $setOnInsert: { _id: "global" } },
		{ upsert: true, runValidators: true, setDefaultsOnInsert: true }
	);
	padraoCache = null;
	cache.clear();
	return getPadrao();
}

async function effective(raw) {
	if (raw.pontosPersonalizados) return raw;
	const padrao = await getPadrao();
	return { ...raw, elo: { ...padrao.elo }, ranking: { ...padrao.ranking } };
}

async function getConfig(guildId) {
	const hit = cache.get(guildId);
	if (hit && Date.now() - hit.at < TTL) return hit.data;
	const settings = await getSettings();
	const doc = await ValorantConfig.findOneAndUpdate(
		{ guildId },
		{ $setOnInsert: { guildId, regiao: settings.integracoes?.henrik?.regiaoPadrao ?? "br" } },
		{ upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
	);
	const data = await effective(doc.toObject());
	cache.set(guildId, { data, at: Date.now() });
	return data;
}

async function updateConfig(guildId, $set) {
	const doc = await ValorantConfig.findOneAndUpdate(
		{ guildId },
		{ $set, $setOnInsert: { guildId } },
		{ upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
	);
	cache.delete(guildId);
	return effective(doc.toObject());
}

const invalidateConfig = (guildId) => cache.delete(guildId);

module.exports = { getConfig, updateConfig, invalidateConfig, getPadrao, updatePadrao };
