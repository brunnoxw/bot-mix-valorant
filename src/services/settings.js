const { env } = require("../config/env");
const BotSettings = require("../database/models/BotSettings");
const { decrypt } = require("./crypto");

const TTL = 30_000;
let cached = null;
let cachedAt = 0;
let botClient = null;

const setSettingsClient = (client) => {
	botClient = client;
};

async function getSettings() {
	if (cached && Date.now() - cachedAt < TTL) return cached;
	const doc = await BotSettings.findOneAndUpdate(
		{ _id: "global" },
		{ $setOnInsert: { _id: "global" } },
		{ upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
	);
	cached = doc.toObject();
	cachedAt = Date.now();
	return cached;
}

async function updateSettings($set, userId) {
	const doc = await BotSettings.findOneAndUpdate(
		{ _id: "global" },
		{ $set: { ...$set, atualizadoPor: userId } },
		{ upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
	);
	cached = doc.toObject();
	cachedAt = Date.now();
	return cached;
}

const invalidateSettings = () => {
	cachedAt = 0;
};

async function getHenrikKey() {
	if (env.HENRIK_API_KEY) return { key: env.HENRIK_API_KEY, source: "env" };
	const s = await getSettings();
	const key = decrypt(s.integracoes?.henrik?.apiKeyEnc);
	return key ? { key, source: "painel" } : { key: null, source: null };
}

async function getBranding() {
	const s = await getSettings();
	const ready = botClient?.isReady?.();
	return {
		nome: s.marca?.nome || (ready ? botClient.user.username : "Painel"),
		descricao: s.marca?.descricao ?? "",
		avatar: ready ? botClient.user.displayAvatarURL({ size: 128, extension: "png" }) : null,
		corEmbed: s.corEmbed,
		manutencao: !!s.manutencao?.ativa,
	};
}

module.exports = { getSettings, updateSettings, invalidateSettings, getHenrikKey, getBranding, setSettingsClient };
