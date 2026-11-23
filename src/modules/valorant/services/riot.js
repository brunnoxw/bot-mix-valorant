const henrik = require("./henrik");
const { tierName, tierIcon, tierColor, agentIcon, mapListIcon, mapUuid } = require("./assets");

class RiotError extends Error {}

const nomeAto = (short) => {
	const m = /^e(\d+)a(\d+)$/i.exec(String(short ?? ""));
	return m ? `E${m[1]} · A${m[2]}` : String(short ?? "").toUpperCase();
};

function tempoAtras(data) {
	const t = new Date(data).getTime();
	if (!t) return "";
	const min = Math.max(0, Math.floor((Date.now() - t) / 60000));
	if (min < 60) return `há ${Math.max(1, min)} min`;
	const h = Math.floor(min / 60);
	if (h < 24) return `há ${h} h`;
	const d = Math.floor(h / 24);
	return d < 30 ? `há ${d} d` : `há ${Math.floor(d / 30)} m`;
}

function resumo(partidas) {
	const n = partidas.length;
	const soma = (f) => partidas.reduce((a, p) => a + f(p), 0);
	const vitorias = partidas.filter((p) => p.venceu === true).length;
	const derrotas = partidas.filter((p) => p.venceu === false).length;
	const k = soma((p) => p.k);
	const d = soma((p) => p.d);
	const tiros = soma((p) => p.tiros);
	return {
		partidas: n,
		vitorias,
		derrotas,
		winrate: n ? Math.round((vitorias / n) * 100) : 0,
		kd: d ? +(k / d).toFixed(2) : k,
		kda: n ? `${(k / n).toFixed(1)} / ${(d / n).toFixed(1)} / ${(soma((p) => p.a) / n).toFixed(1)}` : "-",
		acs: n ? Math.round(soma((p) => p.acs) / n) : 0,
		adr: n ? Math.round(soma((p) => p.adr) / n) : 0,
		hs: tiros ? Math.round((soma((p) => p.headshots) / tiros) * 100) : 0,
	};
}

function agentes(partidas) {
	const por = new Map();
	for (const p of partidas) {
		const a = por.get(p.agenteId) ?? { nome: p.agente, id: p.agenteId, partidas: 0, vitorias: 0, acs: 0 };
		a.partidas++;
		if (p.venceu) a.vitorias++;
		a.acs += p.acs;
		por.set(p.agenteId, a);
	}
	return [...por.values()]
		.sort((x, y) => y.partidas - x.partidas || y.vitorias - x.vitorias)
		.slice(0, 3)
		.map((a) => ({ nome: a.nome, icone: agentIcon(a.id), partidas: a.partidas, winrate: Math.round((a.vitorias / a.partidas) * 100), acs: Math.round(a.acs / a.partidas) }));
}

async function historico(riot) {
	if (!riot?.puuid) throw new RiotError("Esse jogador não tem conta Riot vinculada. Ele pode vincular com /valorant vincular.");
	const regiao = riot.regiao || "br";
	const [mmr, hist, partidas] = await Promise.all([
		henrik.getMmr(regiao, riot.puuid),
		henrik.getMmrHistory(regiao, riot.puuid).catch(() => null),
		henrik.getCompetitivas(regiao, riot.puuid).catch(() => []),
	]);
	const lista = Array.isArray(hist?.history) ? hist.history : [];
	const rrPorPartida = new Map(lista.map((h) => [h.match_id, h.last_change]));
	const atualTier = mmr?.current?.tier?.id ?? 0;
	const picoTier = mmr?.peak?.tier?.id ?? 0;
	return {
		conta: { nome: riot.nome, tag: riot.tag, nivel: riot.nivel ?? 0, regiao: regiao.toUpperCase() },
		atual: {
			tier: atualTier,
			nome: tierName(atualTier),
			cor: tierColor(atualTier),
			icone: tierIcon(atualTier, "large"),
			rr: mmr?.current?.rr ?? 0,
			ultima: mmr?.current?.last_change ?? 0,
			faltam: mmr?.current?.games_needed_for_rating ?? 0,
		},
		pico: picoTier ? { tier: picoTier, nome: tierName(picoTier), icone: tierIcon(picoTier), ato: nomeAto(mmr?.peak?.season?.short) } : null,
		atos: (mmr?.seasonal ?? [])
			.slice(-6)
			.reverse()
			.map((s) => ({ ato: nomeAto(s.season?.short), tier: s.end_tier?.id ?? 0, nome: tierName(s.end_tier?.id ?? 0), icone: tierIcon(s.end_tier?.id ?? 0), vitorias: s.wins ?? 0, partidas: s.games ?? 0 })),
		curva: lista
			.slice(0, 20)
			.reverse()
			.map((h) => h.elo)
			.filter((e) => Number.isFinite(e)),
		resumo: resumo(partidas),
		agentes: agentes(partidas),
		partidas: partidas.slice(0, 6).map((p) => ({
			...p,
			agenteIcone: agentIcon(p.agenteId),
			mapaImg: mapListIcon(p.mapaId ?? mapUuid(p.mapa)),
			rr: rrPorPartida.has(p.id) ? rrPorPartida.get(p.id) : null,
			quando: tempoAtras(p.data),
		})),
	};
}

function exemplo() {
	const ag = ["add6443a-41bd-e414-f6ad-e58d267f4e95", "320b2a48-4d9b-a075-30f1-1f93a9b638fa", "8e253930-4c05-31dd-1b6c-968525494517"];
	const mapas = ["Ascent", "Bind", "Lotus", "Haven", "Split", "Sunset"];
	const partidas = mapas.map((mapa, i) => ({
		id: `ex${i}`,
		mapa,
		venceu: i % 3 !== 1,
		placar: i % 3 !== 1 ? [13, 7 + i] : [9, 13],
		k: 22 - i,
		d: 14 + (i % 3),
		a: 6,
		acs: 268 - i * 14,
		adr: 172 - i * 8,
		agenteIcone: agentIcon(ag[i % 3]),
		mapaImg: mapListIcon(mapUuid(mapa)),
		rr: i % 3 !== 1 ? 21 - i : -17,
		quando: i ? `há ${i * 5} h` : "há 40 min",
	}));
	return {
		conta: { nome: "Jogador", tag: "BR1", nivel: 214, regiao: "BR" },
		atual: { tier: 21, nome: tierName(21), cor: tierColor(21), icone: tierIcon(21, "large"), rr: 64, ultima: 21, faltam: 0 },
		pico: { tier: 22, nome: tierName(22), icone: tierIcon(22), ato: "E10 · A3" },
		atos: [21, 20, 22, 19, 18, 18].map((t, i) => ({ ato: `E${11 - Math.floor(i / 3)} · A${3 - (i % 3)}`, tier: t, nome: tierName(t), icone: tierIcon(t), vitorias: 30 - i, partidas: 52 })),
		curva: [1820, 1838, 1822, 1845, 1861, 1849, 1870, 1888, 1871, 1892, 1910, 1896, 1915, 1931, 1914, 1935, 1950, 1933, 1953, 1964],
		resumo: { partidas: 10, vitorias: 7, derrotas: 3, winrate: 70, kd: 1.42, kda: "20.1 / 14.2 / 6.0", acs: 247, adr: 158, hs: 27 },
		agentes: [
			{ nome: "Jett", icone: agentIcon(ag[0]), partidas: 5, winrate: 80, acs: 262 },
			{ nome: "Sova", icone: agentIcon(ag[1]), partidas: 3, winrate: 67, acs: 231 },
			{ nome: "Omen", icone: agentIcon(ag[2]), partidas: 2, winrate: 50, acs: 214 },
		],
		partidas,
	};
}

module.exports = { historico, exemplo, RiotError, nomeAto, tempoAtras, resumo, agentes };
