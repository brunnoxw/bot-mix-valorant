const { getHenrikKey } = require("../../../services/settings");
const { createLogger } = require("../../../utils/logger");

const log = createLogger("HENRIK");
const BASE = "https://api.henrikdev.xyz";
const UA = "bot-painel (discord bot)";

class HenrikError extends Error {
	constructor(message, { status = 500, code = null } = {}) {
		super(message);
		this.name = "HenrikError";
		this.status = status;
		this.code = code;
	}
}

const CODE_MESSAGES = {
	22: "Conta Riot não encontrada. Confira o Nome#TAG.",
	24: "Não foi possível buscar os dados dessa conta agora.",
	25: "Essa conta não tem dados de rank (MMR).",
	26: "Partida não encontrada. Confira o ID e a região.",
	27: "Modo de jogo inválido.",
	43: "ID inválido.",
};
const STATUS_MESSAGES = {
	400: "Requisição inválida para a HenrikDev.",
	401: "Chave da HenrikDev ausente. Configure no painel admin → Integrações.",
	403: "Chave da HenrikDev inválida ou sem permissão.",
	404: "Não encontrado na HenrikDev.",
	408: "A Riot demorou demais para responder. Tente de novo.",
	429: "Limite de requisições da HenrikDev atingido. Aguarde um pouco.",
	503: "A API da Riot/HenrikDev está fora do ar no momento.",
};

const state = {
	requests: 0,
	cacheHits: 0,
	errors: 0,
	lastStatus: null,
	lastError: null,
	limit: null,
	remaining: null,
	resetAt: null,
	failures: 0,
	circuitOpenUntil: 0,
};

const cache = new Map();
const remoteExpiry = new Map();
const recentMatches = new Map();
function cacheGet(key) {
	const hit = cache.get(key);
	if (!hit) return undefined;
	if (hit.exp < Date.now()) {
		cache.delete(key);
		return undefined;
	}
	state.cacheHits++;
	return hit.value;
}
function cacheSet(key, value, ttlMs) {
	if (cache.size > 2000) cache.delete(cache.keys().next().value);
	cache.set(key, { value, exp: Date.now() + ttlMs });
}

let active = 0;
const queue = [];
function schedule(fn) {
	return new Promise((resolve, reject) => {
		queue.push({ fn, resolve, reject });
		pump();
	});
}
function pump() {
	while (active < 2 && queue.length) {
		const { fn, resolve, reject } = queue.shift();
		active++;
		fn()
			.then(resolve, reject)
			.finally(() => {
				active--;
				pump();
			});
	}
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readRateHeaders(res) {
	const n = (h) => {
		const v = Number(res.headers.get(h));
		return Number.isFinite(v) ? v : null;
	};
	state.limit = n("x-ratelimit-limit") ?? state.limit;
	state.remaining = n("x-ratelimit-remaining") ?? state.remaining;
	const reset = n("x-ratelimit-reset");
	if (reset != null) state.resetAt = Date.now() + reset * 1000;
}

async function rawRequest(path, query, attempt = 0) {
	if (state.circuitOpenUntil > Date.now()) {
		throw new HenrikError("A HenrikDev está instável. Tentando de novo em instantes.", { status: 503 });
	}
	const { key } = await getHenrikKey();
	if (!key) throw new HenrikError(STATUS_MESSAGES[401], { status: 401 });

	if (state.remaining === 0 && state.resetAt && state.resetAt > Date.now()) {
		await sleep(Math.min(state.resetAt - Date.now(), 20_000));
	}

	const url = new URL(BASE + path);
	for (const [k, v] of Object.entries(query ?? {})) if (v != null) url.searchParams.set(k, String(v));

	state.requests++;
	let res;
	try {
		res = await fetch(url, {
			headers: { Authorization: key, Accept: "application/json", "User-Agent": UA },
			signal: AbortSignal.timeout(15_000),
		});
	} catch (e) {
		onFailure(e.message);
		throw new HenrikError("Não foi possível falar com a HenrikDev (timeout/rede).", { status: 503 });
	}
	readRateHeaders(res);
	state.lastStatus = res.status;
	const ttl = Number(res.headers.get("x-cache-ttl"));
	if (Number.isFinite(ttl) && ttl > 0) remoteExpiry.set(path, Date.now() + Math.min(ttl, 3600) * 1000);

	if (res.status === 429 && attempt === 0) {
		const wait = Number(res.headers.get("retry-after")) || Number(res.headers.get("x-ratelimit-reset")) || 5;
		log.warn(`429 da HenrikDev, aguardando ${wait}s...`);
		await sleep(Math.min(wait, 60) * 1000);
		return rawRequest(path, query, 1);
	}

	const body = await res.json().catch(() => null);
	if (!res.ok) {
		if (res.status >= 500) onFailure(`HTTP ${res.status}`);
		state.errors++;
		const code = body?.errors?.[0]?.code ?? null;
		const message = CODE_MESSAGES[code] ?? STATUS_MESSAGES[res.status] ?? body?.errors?.[0]?.message ?? `Erro ${res.status} na HenrikDev.`;
		state.lastError = { at: Date.now(), status: res.status, code, message };
		throw new HenrikError(message, { status: res.status === 401 || res.status === 403 ? 502 : res.status, code });
	}
	state.failures = 0;
	return body?.data ?? body;
}

function onFailure(reason) {
	state.errors++;
	state.failures++;
	state.lastError = { at: Date.now(), status: null, code: null, message: reason };
	if (state.failures >= 3) {
		state.circuitOpenUntil = Date.now() + 60_000;
		state.failures = 0;
		log.error("3 falhas seguidas na HenrikDev — pausando chamadas por 60s.");
	}
}

async function cached(key, ttlMs, path, query, { fresh = false } = {}) {
	const hit = fresh ? undefined : cacheGet(key);
	if (hit !== undefined) return hit;
	const value = await schedule(() => rawRequest(path, query));
	cacheSet(key, value, ttlMs);
	return value;
}

const enc = encodeURIComponent;
const MIN = 60_000;

function parseRiotId(input) {
	const m = String(input ?? "")
		.trim()
		.match(/^(.{3,16})#([^\s#]{3,5})$/u);
	return m ? { name: m[1].trim(), tag: m[2].trim() } : null;
}

const getAccount = (name, tag) =>
	cached(`acc:${name.toLowerCase()}#${tag.toLowerCase()}`, 10 * MIN, `/valorant/v2/account/${enc(name)}/${enc(tag)}`);

const getAccountByPuuid = (puuid) => cached(`accp:${puuid}`, 10 * MIN, `/valorant/v2/by-puuid/account/${enc(puuid)}`);

const getMmr = (region, puuid, platform = "pc") =>
	cached(`mmr:${region}:${puuid}`, 5 * MIN, `/valorant/v3/by-puuid/mmr/${enc(region)}/${platform}/${enc(puuid)}`);

const getMatch = (region, matchId) => cached(`match:${matchId}`, 360 * MIN, `/valorant/v4/match/${enc(region)}/${enc(matchId)}`);

const getMmrHistory = (region, puuid, platform = "pc") =>
	cached(`mmrh:${region}:${puuid}`, 5 * MIN, `/valorant/v2/by-puuid/mmr-history/${enc(region)}/${platform}/${enc(puuid)}`);

function resumirPartida(raw, puuid) {
	const eu = raw?.players?.find((p) => p.puuid === puuid);
	if (!eu) return null;
	const meu = raw.teams?.find((t) => t.team_id === eu.team_id);
	const outro = raw.teams?.find((t) => t.team_id !== eu.team_id);
	const rounds = raw.rounds?.length || (meu?.rounds?.won ?? 0) + (meu?.rounds?.lost ?? 0) || 1;
	const s = eu.stats ?? {};
	const tiros = (s.headshots ?? 0) + (s.bodyshots ?? 0) + (s.legshots ?? 0);
	const empate = meu && outro && !meu.won && !outro.won;
	return {
		id: raw.metadata?.match_id ?? null,
		mapa: raw.metadata?.map?.name ?? "?",
		mapaId: raw.metadata?.map?.id ?? null,
		data: raw.metadata?.started_at ?? null,
		agente: eu.agent?.name ?? "?",
		agenteId: eu.agent?.id ?? null,
		venceu: empate ? null : !!meu?.won,
		placar: [meu?.rounds?.won ?? 0, meu?.rounds?.lost ?? 0],
		k: s.kills ?? 0,
		d: s.deaths ?? 0,
		a: s.assists ?? 0,
		acs: Math.round((s.score ?? 0) / rounds),
		adr: Math.round((s.damage?.dealt ?? 0) / rounds),
		headshots: s.headshots ?? 0,
		tiros,
	};
}

async function getCompetitivas(region, puuid, size = 10, platform = "pc") {
	const key = `comp:${region}:${puuid}`;
	const hit = cacheGet(key);
	if (hit !== undefined) return hit;
	const lista = await schedule(() => rawRequest(`/valorant/v4/by-puuid/matches/${enc(region)}/${platform}/${enc(puuid)}`, { mode: "competitive", size }));
	const resumo = (Array.isArray(lista) ? lista : []).map((raw) => resumirPartida(raw, puuid)).filter(Boolean);
	cacheSet(key, resumo, 5 * MIN);
	return resumo;
}

async function getRecentCustoms(region, puuid, size = 5, platform = "pc", { fresh = false } = {}) {
	const path = `/valorant/v4/by-puuid/matches/${enc(region)}/${platform}/${enc(puuid)}`;
	let list;
	try {
		list = await cached(`list:${region}:${puuid}:custom`, MIN, path, { mode: "custom", size }, { fresh });
	} catch (e) {
		if (e.code !== 27) throw e;
		list = await cached(`list:${region}:${puuid}`, MIN, path, { size: Math.max(size, 10) }, { fresh });
	}
	const customs = (Array.isArray(list) ? list : []).filter(isCustom).slice(0, size);
	for (const raw of customs) {
		const id = raw?.metadata?.match_id;
		if (!id) continue;
		if (recentMatches.size > 300) recentMatches.delete(recentMatches.keys().next().value);
		recentMatches.set(id, { raw, exp: Date.now() + 30 * MIN });
	}
	return customs;
}

function matchFromLists(matchId) {
	const hit = recentMatches.get(matchId);
	if (!hit) return null;
	if (hit.exp < Date.now()) {
		recentMatches.delete(matchId);
		return null;
	}
	return hit.raw;
}

function listExpiry(region, puuid, platform = "pc") {
	const exp = remoteExpiry.get(`/valorant/v4/by-puuid/matches/${enc(region)}/${platform}/${enc(puuid)}`);
	return exp && exp > Date.now() ? exp : null;
}

const CLUSTER_REGIAO = [
	[/s[aã]o paulo/i, "br"],
	[/santiago|bogot[aá]|m[eé]xico|miami|lima|buenos aires/i, "latam"],
	[/virginia|oregon|illinois|texas|georgia|california|chicago|dallas|atlanta|ashburn|ohio|seattle|denver|phoenix/i, "na"],
];
const regiaoDoCluster = (cluster) => CLUSTER_REGIAO.find(([rx]) => rx.test(String(cluster ?? "")))?.[1] ?? null;

async function regiaoReal(regiaoApi, puuid, { padrao } = {}) {
	const r = String(regiaoApi ?? "").toLowerCase();
	if (r && r !== "na") return { regiao: r, conferida: true };
	const fallback = ["na", "br", "latam"].includes(padrao) ? padrao : "na";
	if (!puuid) return { regiao: fallback, conferida: false };
	try {
		const list = await cached(`reg:${puuid}`, 60 * MIN, `/valorant/v4/by-puuid/matches/na/pc/${enc(puuid)}`, { size: 10 });
		const votos = {};
		for (const m of Array.isArray(list) ? list : []) {
			const reg = regiaoDoCluster(m?.metadata?.cluster);
			if (reg) votos[reg] = (votos[reg] ?? 0) + 1;
		}
		const melhor = Object.entries(votos).sort((a, b) => b[1] - a[1])[0];
		if (melhor) return { regiao: melhor[0], conferida: true };
		return { regiao: fallback, conferida: true };
	} catch {
		return { regiao: fallback, conferida: false };
	}
}

function isCustom(raw) {
	const q = raw?.metadata?.queue;
	const s = `${q?.id ?? ""} ${q?.name ?? ""} ${raw?.metadata?.mode ?? ""}`.toLowerCase();
	return s.includes("custom");
}

async function getStatus() {
	const { key, source } = await getHenrikKey();
	return {
		configurada: !!key,
		origem: source,
		requisicoes: state.requests,
		cacheHits: state.cacheHits,
		erros: state.errors,
		ultimoStatus: state.lastStatus,
		ultimoErro: state.lastError,
		limite: state.limit,
		restante: state.remaining,
		resetEm: state.resetAt,
		pausadaAte: state.circuitOpenUntil > Date.now() ? state.circuitOpenUntil : null,
		cacheItens: cache.size,
	};
}

const clearCache = () => cache.clear();

module.exports = {
	HenrikError,
	parseRiotId,
	getAccount,
	getAccountByPuuid,
	getMmr,
	getMatch,
	getMmrHistory,
	getCompetitivas,
	resumirPartida,
	getRecentCustoms,
	matchFromLists,
	listExpiry,
	isCustom,
	regiaoReal,
	regiaoDoCluster,
	getStatus,
	clearCache,
};
