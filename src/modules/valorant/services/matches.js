const ValorantMatch = require("../models/ValorantMatch");
const ValorantPlayer = require("../models/ValorantPlayer");
const henrik = require("./henrik");
const { getConfig } = require("./config");
const { computeEloDeltas } = require("./elo");
const { agentIcon, mapSplash, mapListIcon, tierIcon } = require("./assets");
const { PlayerError } = require("./players");

const MATCH_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeMatch(raw) {
	const m = raw?.metadata ?? {};
	const teams = (raw?.teams ?? []).map((t) => ({
		id: t.team_id ?? t.teamId,
		venceu: !!t.won,
		rounds: t.rounds?.won ?? t.rounds_won ?? 0,
	}));
	const roundsTotal = raw?.rounds?.length || teams.reduce((acc, t) => acc + (t.rounds || 0), 0) || 1;
	const players = (raw?.players ?? []).map((p) => {
		const s = p.stats ?? {};
		const score = s.score ?? 0;
		return {
			puuid: p.puuid,
			nome: p.name,
			tag: p.tag,
			time: p.team_id ?? p.team,
			agente: { id: p.agent?.id ?? null, nome: p.agent?.name ?? "?" },
			tier: p.tier?.id ?? 0,
			score,
			acs: Math.round(score / roundsTotal),
			kills: s.kills ?? 0,
			deaths: s.deaths ?? 0,
			assists: s.assists ?? 0,
			headshots: s.headshots ?? 0,
			bodyshots: s.bodyshots ?? 0,
			legshots: s.legshots ?? 0,
			dano: s.damage?.dealt ?? s.damage?.made ?? 0,
		};
	});
	return {
		matchId: m.match_id ?? m.matchid,
		mapa: { id: m.map?.id ?? null, nome: m.map?.name ?? "Desconhecido" },
		modo: m.queue?.id ?? m.mode ?? "custom",
		regiao: m.region ?? null,
		servidor: m.cluster ?? null,
		iniciadaEm: m.started_at ? new Date(m.started_at) : null,
		duracaoMs: m.game_length_in_ms ?? null,
		rounds: roundsTotal,
		times: teams,
		vencedor: teams.find((t) => t.venceu)?.id ?? null,
		jogadores: players,
	};
}

function bonus(cfg, { mvp, venceu, sequencia }) {
	let extra = 0;
	if (mvp && cfg.elo.bonusMvp) extra += cfg.elo.bonusMvp;
	if (venceu && cfg.elo.bonusSequencia && Math.max(0, sequencia ?? 0) + 1 >= cfg.elo.sequenciaMinima) extra += cfg.elo.bonusSequencia;
	return extra;
}

function motivoNaoConta(raw, { teste = false } = {}) {
	if (!henrik.isCustom(raw)) return "Não é uma partida personalizada.";
	const md = raw?.metadata ?? {};
	const modo = String(md.queue?.mode_type ?? md.mode_type ?? "").trim();
	const mapa = String(md.map?.name ?? "");
	if (!teste && ((modo && modo.toLowerCase() !== "standard") || /^skirmish/i.test(mapa))) {
		return `Só personalizadas no modo Padrão contam (essa foi ${modo || mapa}).`;
	}
	if (md.is_completed === false) return "A partida não foi terminada.";
	const porTime = new Map();
	for (const p of raw?.players ?? []) {
		const t = p.team_id ?? p.team;
		porTime.set(t, (porTime.get(t) ?? 0) + 1);
	}
	const tamanhos = [...porTime.values()];
	if (porTime.size !== 2 || tamanhos.some((n) => n < (teste ? 1 : 2) || n > 5)) {
		return `Só contam partidas de 2v2 até 5v5 (essa foi ${tamanhos.join("v") || "sem times"}).`;
	}
	return null;
}

async function buscarPartida(guildId, matchId, cfg, rawConhecida) {
	const pronta = rawConhecida?.metadata?.match_id === matchId ? rawConhecida : henrik.matchFromLists(matchId);
	if (pronta) return pronta;
	const regioesContas = await ValorantPlayer.distinct("riot.regiao", { guildId, "riot.puuid": { $type: "string" } });
	const regioes = [...new Set([cfg.regiao, ...regioesContas].filter(Boolean))].slice(0, 4);
	let ultimoErro;
	for (const r of regioes) {
		try {
			return await henrik.getMatch(r, matchId);
		} catch (e) {
			if (e.status !== 404 && e.code !== 26) throw e;
			ultimoErro = e;
		}
	}
	throw ultimoErro ?? new PlayerError("Partida não encontrada.", 404);
}

async function prepare(guildId, rawMatchId, { raw: rawConhecida, teste = false } = {}) {
	const matchId = String(rawMatchId ?? "").trim().toLowerCase();
	if (!MATCH_ID_RE.test(matchId)) throw new PlayerError("ID de partida inválido (formato UUID).");

	const cfg = await getConfig(guildId);
	if (await ValorantMatch.exists({ guildId, matchId })) throw new PlayerError("Essa partida já foi importada.", 409);

	const raw = await buscarPartida(guildId, matchId, cfg, rawConhecida);
	const naoConta = motivoNaoConta(raw, { teste });
	if (naoConta) throw new PlayerError(naoConta);
	const match = normalizeMatch(raw);
	if (match.times.length !== 2 || match.jogadores.length < 2) throw new PlayerError("Partida incompleta ou em andamento.");

	const vinculados = await ValorantPlayer.find({ guildId, "riot.puuid": { $in: match.jogadores.map((j) => j.puuid) } }).lean();
	const byPuuid = new Map(vinculados.map((p) => [p.riot.puuid, p]));

	const mvp = [...match.jogadores].sort((a, b) => b.acs - a.acs)[0];

	const deltas = computeEloDeltas({
		k: cfg.elo.k,
		pesoAcs: cfg.elo.pesoAcs,
		acsMin: cfg.elo.acsMin,
		acsMax: cfg.elo.acsMax,
		pesoPlacar: cfg.elo.pesoPlacar,
		teams: match.times.map((t) => ({
			id: t.id,
			won: t.venceu,
			rounds: t.rounds,
			players: match.jogadores
				.filter((j) => j.time === t.id && byPuuid.has(j.puuid))
				.map((j) => ({ key: j.puuid, elo: byPuuid.get(j.puuid).elo, acs: j.acs })),
		})),
	});

	match.jogadores = match.jogadores.map((j) => {
		const p = byPuuid.get(j.puuid);
		const venceu = !!match.vencedor && match.vencedor === j.time;
		const extra = p ? bonus(cfg, { mvp: j === mvp, venceu, sequencia: p.sequencia }) : 0;
		return { ...j, userId: p?.userId ?? null, mvp: j === mvp, eloAntes: p?.elo ?? null, eloDelta: p ? (deltas.get(j.puuid) ?? 0) + extra : 0 };
	});
	match.times = match.times.map((t) => {
		const elos = match.jogadores.filter((j) => j.time === t.id && j.eloAntes != null).map((j) => j.eloAntes);
		return { ...t, eloMedio: elos.length ? Math.round(elos.reduce((a, b) => a + b, 0) / elos.length) : null };
	});

	return { match, cfg, linkedCount: vinculados.length };
}

async function previewImport(guildId, matchId, opts) {
	const { match, cfg, linkedCount } = await prepare(guildId, matchId, opts);
	return {
		match: serializeMatch({ ...match, status: "preview", temporada: cfg.temporada.numero }),
		vinculados: linkedCount,
		minimo: cfg.elo.minimoVinculados,
		podeImportar: linkedCount >= cfg.elo.minimoVinculados,
	};
}

async function importMatch(guildId, matchId, importadaPor, opts = {}) {
	const { match, cfg, linkedCount } = await prepare(guildId, matchId, opts);
	const minimo = opts.minimo ?? cfg.elo.minimoVinculados;
	if (linkedCount < minimo) {
		throw new PlayerError(`Precisa de pelo menos ${minimo} jogadores vinculados (encontrados: ${linkedCount}).`);
	}

	const doc = await ValorantMatch.create({ ...match, guildId, temporada: cfg.temporada.numero, importadaPor });
	await applyToPlayers(guildId, match);
	return serializeMatch(doc.toObject());
}

async function applyToPlayers(guildId, match) {
	const ops = match.jogadores
		.filter((j) => j.userId)
		.map((j) => {
			const venceu = match.vencedor === j.time;
			const empate = !match.vencedor;
			const novoElo = Math.max(0, j.eloAntes + j.eloDelta);
			return {
				updateOne: {
					filter: { guildId, userId: j.userId },
					update: [
						{
							$set: {
								elo: novoElo,
								eloPico: { $max: ["$eloPico", novoElo] },
								partidas: { $add: ["$partidas", 1] },
								vitorias: { $add: ["$vitorias", venceu ? 1 : 0] },
								derrotas: { $add: ["$derrotas", !venceu && !empate ? 1 : 0] },
								sequencia: empate
									? "$sequencia"
									: venceu
										? { $cond: [{ $gt: ["$sequencia", 0] }, { $add: ["$sequencia", 1] }, 1] }
										: { $cond: [{ $lt: ["$sequencia", 0] }, { $subtract: ["$sequencia", 1] }, -1] },
								kills: { $add: ["$kills", j.kills] },
								deaths: { $add: ["$deaths", j.deaths] },
								assists: { $add: ["$assists", j.assists] },
								score: { $add: ["$score", j.score] },
								rounds: { $add: ["$rounds", match.rounds] },
								headshots: { $add: ["$headshots", j.headshots] },
								bodyshots: { $add: ["$bodyshots", j.bodyshots] },
								legshots: { $add: ["$legshots", j.legshots] },
								dano: { $add: ["$dano", j.dano] },
								mvps: { $add: ["$mvps", j.mvp ? 1 : 0] },
								ultimaPartida: match.iniciadaEm ?? new Date(),
							},
						},
					],
				},
			};
		});
	if (ops.length) await ValorantPlayer.bulkWrite(ops, { ordered: false });
}

async function applyManualResult(guildId, mix, vencedor, importadaPor) {
	const cfg = await getConfig(guildId);
	const matchId = `mix-${guildId}-${mix.numero}`;
	if (await ValorantMatch.exists({ guildId, matchId })) throw new PlayerError("O resultado deste mix já foi registrado.", 409);
	const ids = [...mix.red, ...mix.blue];
	const players = await ValorantPlayer.find({ guildId, userId: { $in: ids } }).lean();
	const byId = new Map(players.map((p) => [p.userId, p]));
	const teamOf = (t) => (t === "red" ? mix.red : mix.blue);
	const deltas = computeEloDeltas({
		k: cfg.elo.k,
		pesoAcs: false,
		pesoPlacar: false,
		teams: ["red", "blue"].map((t) => ({
			id: t,
			won: vencedor === t,
			players: teamOf(t).map((id) => ({ key: id, elo: byId.get(id)?.elo ?? cfg.elo.inicial, acs: 0 })),
		})),
	});
	const TEAM_ID = { red: "Red", blue: "Blue" };
	const match = {
		matchId,
		modo: "manual",
		mapa: { id: null, nome: mix.mapa ?? "Desconhecido" },
		regiao: cfg.regiao,
		iniciadaEm: mix.iniciadoEm ?? new Date(),
		rounds: 0,
		times: ["red", "blue"].map((t) => ({ id: TEAM_ID[t], venceu: vencedor === t, rounds: 0, eloMedio: null })),
		vencedor: TEAM_ID[vencedor],
		jogadores: ["red", "blue"].flatMap((t) =>
			teamOf(t).map((id) => {
				const p = byId.get(id);
				return {
					puuid: p?.riot?.puuid ?? id,
					nome: p?.riot?.nome ?? p?.username ?? id,
					tag: p?.riot?.tag ?? "",
					userId: id,
					time: TEAM_ID[t],
					agente: { id: null, nome: "?" },
					tier: p?.riot?.rank?.tier ?? 0,
					score: 0,
					acs: 0,
					kills: 0,
					deaths: 0,
					assists: 0,
					headshots: 0,
					bodyshots: 0,
					legshots: 0,
					dano: 0,
					mvp: false,
					eloAntes: p?.elo ?? cfg.elo.inicial,
					eloDelta: (deltas.get(id) ?? 0) + bonus(cfg, { mvp: false, venceu: vencedor === t, sequencia: p?.sequencia }),
				};
			})
		),
	};
	for (const id of ids) if (!byId.has(id)) await require("./players").ensurePlayer(guildId, id);
	const doc = await ValorantMatch.create({ ...match, guildId, temporada: cfg.temporada.numero, importadaPor });
	await applyToPlayers(guildId, match);
	return serializeMatch(doc.toObject());
}

async function voidMatch(guildId, id, anuladaPor) {
	const cfg = await getConfig(guildId);
	const m = await ValorantMatch.findOne({ guildId, _id: id }).lean();
	if (!m) throw new PlayerError("Partida não encontrada.", 404);
	if (m.status === "anulada") throw new PlayerError("Essa partida já foi anulada.", 409);
	if (m.temporada !== cfg.temporada.numero) throw new PlayerError("Só dá para anular partidas da temporada atual.");

	const ops = m.jogadores
		.filter((j) => j.userId)
		.map((j) => {
			const venceu = m.vencedor === j.time;
			const empate = !m.vencedor;
			return {
				updateOne: {
					filter: { guildId, userId: j.userId },
					update: {
						$inc: {
							elo: -j.eloDelta,
							partidas: -1,
							vitorias: venceu ? -1 : 0,
							derrotas: !venceu && !empate ? -1 : 0,
							kills: -j.kills,
							deaths: -j.deaths,
							assists: -j.assists,
							score: -j.score,
							rounds: -m.rounds,
							headshots: -j.headshots,
							bodyshots: -j.bodyshots,
							legshots: -j.legshots,
							dano: -j.dano,
							mvps: j.mvp ? -1 : 0,
						},
						$set: { sequencia: 0 },
					},
				},
			};
		});
	if (ops.length) await ValorantPlayer.bulkWrite(ops, { ordered: false });
	await ValorantPlayer.updateMany({ guildId, elo: { $lt: 0 } }, { $set: { elo: 0 } });
	await ValorantMatch.updateOne({ _id: m._id }, { $set: { status: "anulada", anuladaPor, anuladaEm: new Date() } });
	return { ok: true };
}

async function recentCustomsFor(guildId, userId) {
	const p = await ValorantPlayer.findOne({ guildId, userId }).lean();
	if (!p?.riot?.puuid) throw new PlayerError("Esse jogador não tem conta Riot vinculada.", 404);
	const list = await henrik.getRecentCustoms(p.riot.regiao, p.riot.puuid, 5);
	const ids = list.map((r) => r?.metadata?.match_id).filter(Boolean);
	const importadas = new Set((await ValorantMatch.find({ guildId, matchId: { $in: ids } }, { matchId: 1 }).lean()).map((x) => x.matchId));
	return list.map((raw) => {
		const m = normalizeMatch(raw);
		const placar = m.times.map((t) => t.rounds).join(" : ");
		return {
			matchId: m.matchId,
			mapa: { ...m.mapa, icone: mapListIcon(m.mapa.id) },
			iniciadaEm: m.iniciadaEm,
			placar,
			jogadores: m.jogadores.length,
			importada: importadas.has(m.matchId),
			naoConta: motivoNaoConta(raw),
		};
	});
}

function serializeMatch(m) {
	return {
		id: m._id ? String(m._id) : null,
		matchId: m.matchId,
		status: m.status,
		temporada: m.temporada,
		mapa: { ...m.mapa, splash: mapSplash(m.mapa?.id), icone: mapListIcon(m.mapa?.id) },
		modo: m.modo,
		regiao: m.regiao,
		servidor: m.servidor,
		iniciadaEm: m.iniciadaEm,
		duracaoMs: m.duracaoMs,
		rounds: m.rounds,
		times: m.times,
		vencedor: m.vencedor,
		jogadores: (m.jogadores ?? [])
			.map((j) => ({ ...j, agente: { ...j.agente, icone: agentIcon(j.agente?.id) }, tierIcone: j.tier ? tierIcon(j.tier) : null }))
			.sort((a, b) => b.acs - a.acs),
		importadaPor: m.importadaPor,
		anuladaPor: m.anuladaPor,
		criadaEm: m.createdAt,
	};
}

module.exports = { normalizeMatch, motivoNaoConta, previewImport, importMatch, applyManualResult, voidMatch, recentCustomsFor, serializeMatch, MATCH_ID_RE };
