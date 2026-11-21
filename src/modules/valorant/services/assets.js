const MEDIA = "https://media.valorant-api.com";
const TIERS_UUID = "03621f52-342b-cf4e-4f86-9350a49c6d04";

const MAP_UUIDS = {
	Abyss: "224b0a95-48b9-f703-1bd8-67aca101a61f",
	Ascent: "7eaecc1b-4337-bbf6-6ab9-04b8f06b3319",
	Bind: "2c9d57ec-4431-9c5e-2939-8f9ef6dd5cba",
	Breeze: "2fb9a4fd-47b8-4e7d-a969-74b4046ebd53",
	Corrode: "1c18ab1f-420d-0d8b-71d0-77ad3c439115",
	Fracture: "b529448b-4d60-346e-e89e-00a4c527a405",
	Haven: "2bee0dc9-4ffe-519b-1cbd-7fbe763a6047",
	Icebox: "e2ad5c54-4114-a870-9641-8ea21279579a",
	Lotus: "2fe4ed3a-450a-948b-6d6b-e89a78e680a9",
	Pearl: "fd267378-4d1d-484f-ff52-77821ed10dc2",
	Split: "d960549e-485c-e861-8d71-aa9d1aed12a2",
	Summit: "756da597-416b-c0f2-f47b-afbdf28670bc",
	Sunset: "92584fbe-486a-b1b2-9faa-39b0f486b498",
};
const mapUuid = (nome) => MAP_UUIDS[nome] ?? null;

const DIVISOES = ["Ferro", "Bronze", "Prata", "Ouro", "Platina", "Diamante", "Ascendente", "Imortal"];

function tierName(tier) {
	const t = Number(tier) || 0;
	if (t < 3) return "Sem rank";
	if (t >= 27) return "Radiante";
	return `${DIVISOES[Math.floor((t - 3) / 3)]} ${((t - 3) % 3) + 1}`;
}

const tierIcon = (tier, size = "small") => `${MEDIA}/competitivetiers/${TIERS_UUID}/${Number(tier) || 0}/${size === "large" ? "largeicon" : "smallicon"}.png`;
const agentIcon = (id) => (id ? `${MEDIA}/agents/${id}/displayicon.png` : null);
const mapSplash = (id) => (id ? `${MEDIA}/maps/${id}/splash.png` : null);
const mapListIcon = (id) => (id ? `${MEDIA}/maps/${id}/listviewicon.png` : null);
const cardImage = (id, kind = "small") =>
	id ? `${MEDIA}/playercards/${id}/${kind === "wide" ? "wideart" : kind === "large" ? "largeart" : "smallart"}.png` : null;

function tierColor(tier) {
	const t = Number(tier) || 0;
	if (t < 3) return "#6B7280";
	if (t >= 27) return "#FFF3A3";
	return ["#5A5A5A", "#A8714A", "#C3C8CC", "#E6B544", "#3FB8C9", "#C88DF6", "#3EC98A", "#D1435B"][Math.floor((t - 3) / 3)];
}

module.exports = { tierName, tierIcon, tierColor, agentIcon, mapSplash, mapListIcon, cardImage, mapUuid, MAP_UUIDS, TIERS_UUID };
