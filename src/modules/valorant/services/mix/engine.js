const { ChannelType, PermissionFlagsBits, MessageFlags, AttachmentBuilder } = require("discord.js");
const { env } = require("../../../../config/env");
const { getEmoji, getEmojiData } = require("../../../../utils/cache");
const ValorantQueue = require("../../models/ValorantQueue");
const ValorantMix = require("../../models/ValorantMix");
const ValorantPlayer = require("../../models/ValorantPlayer");
const { getConfig } = require("../config");
const { tierName, tierIcon, agentIcon } = require("../assets");
const { balanceTeams, shuffleTeams, forca } = require("./balance");
const { renderTemplate } = require("./templates");
const canvas = require("../../canvas/mix");
const matches = require("../matches");
const henrik = require("../henrik");
const perfil = require("../perfil");
const respostas = require("./respostas");
const { createLogger } = require("../../../../utils/logger");

const log = createLogger("MIX");
const TEAM_NOME = { red: "Time A", blue: "Time B" };
const LADO = { ataque: "Ataque", defesa: "Defesa" };
const OWNERS = new Set(env.OWNER_IDS);

class MixError extends Error {
	constructor(texto, vars = {}) {
		super(respostas.RESPOSTAS[texto] ? respostas.textoSimples(texto, vars) : texto);
		this.texto = texto;
		this.vars = vars;
	}
}

const locks = new Map();
function lock(key, fn) {
	const prev = locks.get(key) ?? Promise.resolve();
	const run = prev.then(fn, fn);
	const tail = run.catch(() => {});
	locks.set(key, tail);
	tail.then(() => locks.get(key) === tail && locks.delete(key));
	return run;
}

const refreshers = new Map();
function scheduleRefresh(key, fn, delay = 350) {
	const st = refreshers.get(key) ?? { timer: null, running: false, again: false };
	refreshers.set(key, st);
	if (st.running) {
		st.again = true;
		return;
	}
	clearTimeout(st.timer);
	st.timer = setTimeout(async () => {
		st.running = true;
		try {
			await fn();
		} catch (e) {
			log.error(`Falha ao atualizar ${key}:`, e.message);
		} finally {
			st.running = false;
			if (st.again) {
				st.again = false;
				scheduleRefresh(key, fn, delay);
			} else refreshers.delete(key);
		}
	}, delay);
}

function isStaff(member, cfg) {
	if (!member) return false;
	if (OWNERS.has(member.id ?? member.user?.id)) return true;
	const perms = member.permissions;
	if (perms?.has?.(PermissionFlagsBits.ManageGuild) || perms?.has?.(PermissionFlagsBits.Administrator)) return true;
	return !!cfg.cargos?.staff && !!member.roles?.cache?.has?.(cfg.cargos.staff);
}

async function playersMap(guildId, ids) {
	const [list, prefs] = await Promise.all([ValorantPlayer.find({ guildId, userId: { $in: ids } }).lean(), perfil.getPerfis(ids)]);
	return new Map(list.map((p) => {
		const pref = prefs.get(p.userId);
		const riot = pref?.esconderTag && p.riot ? { ...p.riot, tag: null } : p.riot;
		return [p.userId, { ...p, riot, _card: perfil.cardDoJogador(pref, p.riot?.cardId) }];
	}));
}

const ultimoEntrou = new Map();

function slot(p, id, capitao, novo = false) {
	const tier = p?.riot?.rank?.tier ?? 0;
	return {
		card: p?._card?.wide ?? null,
		cardLarge: p?._card?.large ?? null,
		novo,
		id,
		nome: p?.username ?? `Jogador ${id.slice(-4)}`,
		avatar: p?.avatar ?? null,
		riot: p?.riot ? perfil.nomeRiot(p.riot) : "",
		tier,
		tierNome: tierName(tier),
		tierIcon: tierIcon(tier, "large"),
		elo: p?.elo ?? 1000,
		capitao,
	};
}

const forcaTime = (ids, map, peso) => ids.reduce((a, id) => a + forca({ elo: map.get(id)?.elo ?? 1000, tier: map.get(id)?.riot?.rank?.tier ?? 0 }, peso), 0);
const mediaPts = (ids, map) => (ids.length ? Math.round(ids.reduce((a, id) => a + (map.get(id)?.elo ?? 1000), 0) / ids.length) : 0);
const listaTexto = (ids, map) =>
	ids.length
		? ids
				.map((id, i) => {
					const p = map.get(id);
					return `${i === 0 ? `${getEmoji("capitao")} ` : ""}<@${id}> · ${tierName(p?.riot?.rank?.tier ?? 0)} · **${p?.elo ?? 1000}** pts`;
				})
				.join("\n")
		: "—";

function baseVars(guild, cfg) {
	const now = new Date();
	return {
		servidor: guild.name,
		temporada: cfg.temporada.nome,
		regiao: String(cfg.regiao).toUpperCase(),
		cor: cfg.corEmbed,
		data: now.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
		hora: now.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }),
	};
}

function teamVars(red, blue, map, cfg) {
	const fr = forcaTime(red, map, cfg.mix.pesoRank);
	const fb = forcaTime(blue, map, cfg.mix.pesoRank);
	return {
		red_lista: listaTexto(red, map),
		blue_lista: listaTexto(blue, map),
		red_capitao: red[0] ? `<@${red[0]}>` : "—",
		blue_capitao: blue[0] ? `<@${blue[0]}>` : "—",
		red_count: red.length,
		blue_count: blue.length,
		red_pontos: mediaPts(red, map),
		blue_pontos: mediaPts(blue, map),
		diferenca: Math.abs(fr - fb),
		_forcaRed: fr,
		_forcaBlue: fb,
	};
}

const proximoNumero = async (guildId) => ((await ValorantMix.findOne({ guildId }, { numero: 1 }).sort({ numero: -1 }).lean())?.numero ?? 0) + 1;

const ACTIVE = ["lados", "mapa", "jogando", "resultado"];
const activeMixOf = (guildId, userId) => ValorantMix.findOne({ guildId, status: { $in: ACTIVE }, $or: [{ red: userId }, { blue: userId }] }, { numero: 1 }).lean();

async function getQueue(guildId, channelId) {
	const cfg = await getConfig(guildId);
	return ValorantQueue.findOneAndUpdate(
		{ guildId, channelId },
		{ $setOnInsert: { guildId, channelId, tamanho: Math.min(5, Math.max(2, cfg.mix.jogadoresPorTime)) } },
		{ upsert: true, returnDocument: "after", lean: true }
	);
}

const MENU_OPCOES = (cfg) => [
	{ label: "Conta Riot", value: "register", description: "Vincular ou trocar sua conta (Nome#TAG)", emoji: getEmojiData("conta") },
	{ label: "Meu perfil", value: "profile", description: "Seu card com rank, pontos e estatísticas", emoji: getEmojiData("perfil") },
	{ label: "Ranking", value: "ranking", description: "Top 10 da temporada", emoji: getEmojiData("trofeu") },
	{ label: "Como funciona", value: "help", description: "Passo a passo do mix", emoji: getEmojiData("ajuda") },
	{ label: "Balancear times", value: "balance", description: `Staff · redistribui pelos pontos e rank (peso ${cfg.mix.pesoRank})`, emoji: getEmojiData("balancear") },
	{ label: "Mudar tamanho", value: "size", description: "Staff · de 2v2 até 5v5", emoji: getEmojiData("config") },
	{ label: "Limpar fila", value: "clear", description: "Staff · tira todo mundo da fila", emoji: getEmojiData("limpar") },
];

async function buildQueuePayload(guild, queue, cfg) {
	const ids = [...queue.red, ...queue.blue];
	const map = await playersMap(guild.id, ids);
	const tv = teamVars(queue.red, queue.blue, map, cfg);
	const total = queue.tamanho * 2;
	const cheio = queue.red.length === queue.tamanho && queue.blue.length === queue.tamanho;
	const proximo = await proximoNumero(guild.id);
	const vars = {
		...baseVars(guild, cfg),
		...tv,
		formato: `${queue.tamanho}v${queue.tamanho}`,
		tamanho: queue.tamanho,
		total_jogadores: total,
		jogadores: ids.length,
		vagas: total - ids.length,
		proximo_mix: proximo,
		status_fila: cheio ? `${getEmoji("sucesso")} Pronto para iniciar` : `Faltam ${total - ids.length} jogador(es)`,
		mapas_pool: cfg.mix.mapas.join(", "),
		imagem: "attachment://fila.png",
	};
	const { components, usesImage } = renderTemplate("fila", cfg, vars, {
		actions: {
			"mix:join": { customId: "valorant:q:join", disabled: ids.length >= total },
			"mix:switch": { customId: "valorant:q:switch", disabled: !ids.length },
			"mix:leave": { customId: "valorant:q:leave", disabled: !ids.length },
			"mix:start": { customId: "valorant:q:start", disabled: !cheio },
			"mix:register": { customId: "valorant:q:register" },
			"mix:profile": { customId: "valorant:q:profile" },
			"mix:ranking": { customId: "valorant:q:ranking" },
			"mix:help": { customId: "valorant:q:help" },
		},
		selects: { "mix:menu": { customId: "valorant:q:menu", options: MENU_OPCOES(cfg) } },
	});
	const files = [];
	if (usesImage) {
		const png = await canvas.renderQueue({ estilo: cfg.visual?.fila,
			servidor: guild.name,
			temporada: cfg.temporada.nome,
			tamanho: queue.tamanho,
			proximoMix: proximo,
			red: queue.red.map((id, i) => slot(map.get(id), id, i === 0, id === ultimoEntrou.get(`${guild.id}:${queue.channelId}`))),
			blue: queue.blue.map((id, i) => slot(map.get(id), id, i === 0, id === ultimoEntrou.get(`${guild.id}:${queue.channelId}`))),
			forcaRed: tv._forcaRed,
			forcaBlue: tv._forcaBlue,
			mapas: cfg.mix.mapas,
			accent: cfg.corEmbed,
		});
		files.push(new AttachmentBuilder(png, { name: "fila.png" }));
	}
	return { components, files, flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

function refreshQueue(client, guildId, channelId) {
	scheduleRefresh(`q:${guildId}:${channelId}`, async () => {
		const queue = await ValorantQueue.findOne({ guildId, channelId }).lean();
		if (!queue?.messageId) return;
		const guild = client.guilds.cache.get(guildId);
		const channel = guild?.channels.cache.get(channelId);
		if (!channel) return;
		const cfg = await getConfig(guildId);
		const payload = await buildQueuePayload(guild, queue, cfg);
		try {
			await channel.messages.edit(queue.messageId, { ...payload, attachments: [] });
		} catch (e) {
			if (e.code === 10008) await removerFila(queue, "a mensagem foi apagada");
			else throw e;
		}
	});
}

async function publishQueue(client, guildId, channelId, userId) {
	const guild = client.guilds.cache.get(guildId);
	const channel = guild?.channels.cache.get(channelId);
	if (!channel?.isTextBased?.()) throw new MixError("canal_invalido");
	const cfg = await getConfig(guildId);
	const queue = await getQueue(guildId, channelId);
	const payload = await buildQueuePayload(guild, queue, cfg);
	const msg = await channel.send(payload);
	if (queue.messageId) await channel.messages.delete(queue.messageId).catch(() => {});
	await ValorantQueue.updateOne({ _id: queue._id }, { $set: { messageId: msg.id, criadoPor: userId } });
	return { channelId, messageId: msg.id };
}

async function touchProfile(guildId, member) {
	await ValorantPlayer.updateOne(
		{ guildId, userId: member.id },
		{ $set: { username: member.displayName ?? member.user?.username, avatar: member.displayAvatarURL({ size: 128, extension: "png" }) } }
	);
}

async function join(guildId, channelId, member) {
	const cfg = await getConfig(guildId);
	if (cfg.cargos.jogador && !member.roles?.cache?.has(cfg.cargos.jogador)) throw new MixError("sem_cargo", { cargo: `<@&${cfg.cargos.jogador}>` });
	const player = await ValorantPlayer.findOne({ guildId, userId: member.id }).lean();
	if (!player?.riot?.puuid) throw new MixError("sem_conta");
	const ativo = await activeMixOf(guildId, member.id);
	if (ativo) throw new MixError("ja_em_mix", { mix_numero: ativo.numero });

	return lock(`q:${guildId}:${channelId}`, async () => {
		const q = await getQueue(guildId, channelId);
		if (q.red.includes(member.id) || q.blue.includes(member.id)) {
			const time = q.red.includes(member.id) ? "red" : "blue";
			return { team: time, already: true, player };
		}
		const total = q.tamanho * 2;
		if (q.red.length + q.blue.length >= total) throw new MixError("fila_cheia");
		let team = q.red.length <= q.blue.length ? "red" : "blue";
		if (q[team].length >= q.tamanho) team = team === "red" ? "blue" : "red";
		await ValorantQueue.updateOne({ _id: q._id }, { $addToSet: { [team]: member.id } });
		await touchProfile(guildId, member);
		ultimoEntrou.set(`${guildId}:${channelId}`, member.id);
		return { team, capitao: q[team].length === 0, player, vaga: q[team].length + 1, tamanho: q.tamanho, naFila: q.red.length + q.blue.length + 1, total };
	});
}

async function switchTeam(guildId, channelId, userId) {
	return lock(`q:${guildId}:${channelId}`, async () => {
		const q = await getQueue(guildId, channelId);
		const from = q.red.includes(userId) ? "red" : q.blue.includes(userId) ? "blue" : null;
		if (!from) throw new MixError("fora_da_fila");
		const to = from === "red" ? "blue" : "red";
		if (q[to].length >= q.tamanho) throw new MixError("time_cheio", { time: TEAM_NOME[to] });
		await ValorantQueue.updateOne({ _id: q._id }, { $pull: { [from]: userId } });
		await ValorantQueue.updateOne({ _id: q._id }, { $push: { [to]: userId } });
		return { team: to };
	});
}

async function leave(guildId, channelId, userId) {
	return lock(`q:${guildId}:${channelId}`, async () => {
		const q = await getQueue(guildId, channelId);
		if (!q.red.includes(userId) && !q.blue.includes(userId)) throw new MixError("fora_da_fila");
		await ValorantQueue.updateOne({ _id: q._id }, { $pull: { red: userId, blue: userId } });
		if (ultimoEntrou.get(`${guildId}:${channelId}`) === userId) ultimoEntrou.delete(`${guildId}:${channelId}`);
	});
}

async function entradaPng(guild, member, r) {
	const map = await playersMap(guild.id, [member.id]);
	return canvas.renderEntrada({ estilo: (await getConfig(guild.id)).visual?.entrada,
		p: slot(map.get(member.id), member.id, r.capitao),
		team: r.team,
		vaga: r.vaga,
		tamanho: r.tamanho,
		naFila: r.naFila,
		total: r.total,
		capitao: !!r.capitao,
		servidor: guild.name,
		proximoMix: await proximoNumero(guild.id),
	});
}

async function balanceQueue(guildId, channelId) {
	return lock(`q:${guildId}:${channelId}`, async () => {
		const cfg = await getConfig(guildId);
		const q = await getQueue(guildId, channelId);
		const ids = [...q.red, ...q.blue];
		if (ids.length < 2) throw new MixError("poucos_para_balancear");
		const map = await playersMap(guildId, ids);
		const r = balanceTeams(
			ids.map((id) => ({ id, elo: map.get(id)?.elo ?? cfg.elo.inicial, tier: map.get(id)?.riot?.rank?.tier ?? 0, time: q.red.includes(id) ? "red" : "blue" })),
			{ pesoRank: cfg.mix.pesoRank }
		);
		await ValorantQueue.updateOne({ _id: q._id }, { $set: { red: r.red, blue: r.blue } });
		return r;
	});
}

const isOwner = (userId) => OWNERS.has(userId);

async function setSize(guildId, channelId, tamanho, { permitir1v1 = false } = {}) {
	return lock(`q:${guildId}:${channelId}`, async () => {
		const q = await getQueue(guildId, channelId);
		const t = Math.min(5, Math.max(permitir1v1 ? 1 : 2, tamanho || 0));
		await ValorantQueue.updateOne({ _id: q._id }, { $set: { tamanho: t, red: q.red.slice(0, t), blue: q.blue.slice(0, t) } });
		return t;
	});
}

async function clearQueue(guildId, channelId) {
	return lock(`q:${guildId}:${channelId}`, async () => {
		await ValorantQueue.updateOne({ guildId, channelId }, { $set: { red: [], blue: [] } });
	});
}

async function startMix(client, guildId, channelId, member) {
	const cfg = await getConfig(guildId);
	return lock(`q:${guildId}:${channelId}`, async () => {
		const q = await getQueue(guildId, channelId);
		const ids = [...q.red, ...q.blue];
		if (q.red.length !== q.tamanho || q.blue.length !== q.tamanho) throw new MixError("times_incompletos", { formato: `${q.tamanho}v${q.tamanho}` });
		const staff = isStaff(member, cfg);
		if (!staff && (cfg.mix.quemInicia === "staff" || !ids.includes(member.id))) throw new MixError("sem_permissao");

		let { red, blue } = q;
		let balanceado = false;
		if (cfg.mix.modoSelecao === "balanceado") {
			const map = await playersMap(guildId, ids);
			const r = balanceTeams(
				ids.map((id) => ({ id, elo: map.get(id)?.elo ?? 1000, tier: map.get(id)?.riot?.rank?.tier ?? 0, time: q.red.includes(id) ? "red" : "blue" })),
				{ pesoRank: cfg.mix.pesoRank }
			);
			red = r.red;
			blue = r.blue;
			balanceado = true;
		} else if (cfg.mix.modoSelecao === "aleatorio") {
			({ red, blue } = shuffleTeams(ids));
		}

		const etapaMapa = { status: "mapa" };
		if (cfg.mix.modoMapa === "capitaes") etapaMapa.vez = "blue";
		else if (cfg.mix.modoMapa === "votacao") {
			etapaMapa.opcoesVoto = [...cfg.mix.mapas].sort(() => Math.random() - 0.5).slice(0, 3);
			etapaMapa.votacaoAte = new Date(Date.now() + 60_000);
		} else etapaMapa.mapa = cfg.mix.mapas[Math.floor(Math.random() * cfg.mix.mapas.length)];

		let mix;
		for (let tent = 0; tent < 3 && !mix; tent++) {
			try {
				mix = await ValorantMix.create({
					guildId,
					numero: await proximoNumero(guildId),
					channelId,
					tamanho: q.tamanho,
					red,
					blue,
					balanceado,
					modoMapa: cfg.mix.modoMapa,
					pool: [...cfg.mix.mapas],
					criadoPor: member.id,
					...etapaMapa,
				});
			} catch (e) {
				if (e.code !== 11000) throw e;
			}
		}
		await ValorantQueue.updateOne({ _id: q._id }, { $set: { red: [], blue: [] } });

		const guild = client.guilds.cache.get(guildId);
		const canalFila = guild.channels.cache.get(channelId);
		const destino = await canalDoMix(guild, canalFila, cfg, mix.numero);
		const payload = await buildMixPayload(guild, mix.toObject(), cfg);
		const msg = await destino.send({ ...payload, allowedMentions: { users: ids } });
		await ValorantMix.updateOne({ _id: mix._id }, { $set: { messageId: msg.id, channelId: destino.id, filaChannelId: channelId } });
		log.ok(`Mix #${mix.numero} iniciado em ${guild.name}${destino.id !== channelId ? ` (#${destino.name})` : ""}.`);

		if (cfg.mix.modoMapa === "votacao") setTimeout(() => endVote(client, mix._id, null, true).catch(() => {}), 61_000).unref?.();
		else if (etapaMapa.mapa) {
			await startGame(client, mix._id);
			refreshMix(client, mix._id);
		}
		return { ...mix.toObject(), channelId: destino.id, messageId: msg.id };
	});
}

async function canalDoMix(guild, canalFila, cfg, numero) {
	const fixo = cfg.canais.partidas ? guild.channels.cache.get(cfg.canais.partidas) : null;
	if (fixo?.isTextBased?.()) return fixo;
	try {
		return await canalFila.threads.create({ name: `🎮 Mix #${numero}`, autoArchiveDuration: 1440, reason: "Mix iniciado" });
	} catch (e) {
		log.warn(`Mix #${numero}: não deu para criar o tópico (${e.message}); usando o canal da fila.`);
		return canalFila;
	}
}

async function canalPorId(guild, id) {
	if (!guild || !id) return null;
	return guild.channels.cache.get(id) ?? (await guild.channels.fetch(id).catch(() => null));
}

const getMix = (id) => ValorantMix.findById(id).lean();

async function authorize(mixId, member, who) {
	const mix = await getMix(mixId);
	if (!mix) throw new MixError("mix_nao_encontrado");
	const cfg = await getConfig(mix.guildId);
	const staff = isStaff(member, cfg);
	const id = member.id;
	const caps = [mix.red[0], mix.blue[0]];
	const ok =
		staff ||
		(who === "capitao_red" && id === mix.red[0]) ||
		(who === "capitao_vez" && id === (mix.vez === "blue" ? mix.blue[0] : mix.red[0])) ||
		(who === "capitao" && caps.includes(id)) ||
		(who === "jogador" && [...mix.red, ...mix.blue].includes(id));
	if (!ok) {
		if (who === "staff") throw new MixError("sem_permissao");
		const cap = who === "capitao_red" ? mix.red[0] : who === "capitao_vez" ? (mix.vez === "blue" ? mix.blue[0] : mix.red[0]) : null;
		throw new MixError("nao_capitao", { capitao: cap ? `<@${cap}>` : "um capitão" });
	}
	return { mix, cfg, staff };
}

const vetoInfo = (mix) => {
	const banidos = new Map(mix.bans.map((b) => [b.mapa, b.time]));
	const todos = [...mix.bans.map((b) => b.mapa), ...mix.pool];
	return { banidos, todos };
};

async function buildMixPayload(guild, mix, cfg) {
	const ids = [...mix.red, ...mix.blue];
	const map = await playersMap(guild.id, ids);
	const tv = teamVars(mix.red, mix.blue, map, cfg);
	const ladoBlue = mix.ladoRed ? (mix.ladoRed === "ataque" ? "defesa" : "ataque") : null;
	const vars = {
		...baseVars(guild, cfg),
		...tv,
		formato: `${mix.tamanho}v${mix.tamanho}`,
		tamanho: mix.tamanho,
		total_jogadores: mix.tamanho * 2,
		mix_numero: mix.numero,
		todos_mencoes: ids.map((id) => `<@${id}>`).join(" "),
		red_mencoes: mix.red.map((id) => `<@${id}>`).join(" "),
		blue_mencoes: mix.blue.map((id) => `<@${id}>`).join(" "),
		lado_red: mix.ladoRed ? LADO[mix.ladoRed] : "—",
		lado_blue: ladoBlue ? LADO[ladoBlue] : "—",
		mapa: mix.mapa ?? "—",
		modo_mapa: { capitaes: "Veto dos capitães", votacao: "Votação", aleatorio: "Sorteio" }[mix.modoMapa],
		iniciado_em: `<t:${Math.floor(new Date(mix.iniciadoEm).getTime() / 1000)}:R>`,
		call_red: mix.calls?.red ? `<#${mix.calls.red}>` : "sem call",
		call_blue: mix.calls?.blue ? `<#${mix.calls.blue}>` : "sem call",
	};
	const m = (acao) => ({ customId: `valorant:m:${acao}:${mix._id}` });
	const slots = (team) => mix[team].map((id, i) => slot(map.get(id), id, i === 0));
	let key;
	let actions = {};
	let selects = {};
	let png = null;
	let fileName = "mix.png";

	if (mix.status === "lados") {
		key = "mix_lados";
		actions = { "mix:side_attack": m("side:ataque"), "mix:side_defense": m("side:defesa"), "mix:side_random": m("side:sorteio"), "mix:cancel": m("cancel") };
		png = () => canvas.renderMatch({ estilo: cfg.visual?.partida, numero: mix.numero, status: "ESCOLHA DE LADO", red: slots("red"), blue: slots("blue"), forcaRed: tv._forcaRed, forcaBlue: tv._forcaBlue });
	} else if (mix.status === "mapa") {
		key = "mix_veto";
		const { banidos, todos } = vetoInfo(mix);
		const votos = mix.votos instanceof Map ? Object.fromEntries(mix.votos) : (mix.votos ?? {});
		const contagem = {};
		for (const v of Object.values(votos)) contagem[v] = (contagem[v] ?? 0) + 1;
		const vezCap = mix.vez ? mix[mix.vez][0] : null;
		Object.assign(vars, {
			vez_time: mix.vez ? TEAM_NOME[mix.vez] : "—",
			vez_capitao: vezCap ? `<@${vezCap}>` : "—",
			mapas_restantes: mix.pool.join(", "),
			mapas_banidos: mix.bans.map((b) => `${b.mapa} (${b.time === "red" ? "Time A" : "Time B"})`).join(", ") || "nenhum",
			votos: `${Object.keys(votos).length}/${ids.length}`,
			instrucao:
				mix.modoMapa === "votacao"
					? `Todos votam! **${Object.keys(votos).length}/${ids.length}** votos · termina <t:${Math.floor(new Date(mix.votacaoAte).getTime() / 1000)}:R>`
					: `Vez de <@${vezCap}> (${TEAM_NOME[mix.vez]}) **banir** um mapa · restam ${mix.pool.length}`,
		});
		const opcoes = mix.modoMapa === "votacao" ? mix.opcoesVoto : mix.pool;
		selects = {
			"mix:veto": {
				customId: `valorant:m:veto:${mix._id}`,
				placeholder: mix.modoMapa === "votacao" ? "Vote no mapa" : `${TEAM_NOME[mix.vez]}: banir um mapa`,
				options: opcoes.map((nome) => ({ label: nome, value: nome, description: mix.modoMapa === "votacao" ? `${contagem[nome] ?? 0} voto(s)` : "Banir este mapa" })),
			},
		};
		actions = { "mix:cancel": m("cancel"), ...(mix.modoMapa === "votacao" ? { "mix:vote_end": m("vote_end") } : {}) };
		fileName = "veto.png";
		png = () =>
			canvas.renderVeto({ estilo: cfg.visual?.veto,
				numero: mix.numero,
				modo: mix.modoMapa,
				vez: mix.vez,
				capitaoVez: vezCap ? map.get(vezCap)?.username : null,
				ladoRed: mix.ladoRed,
				totalVotos: Object.keys(votos).length,
				mapas:
					mix.modoMapa === "votacao"
						? mix.opcoesVoto.map((nome) => ({ nome, status: "livre", votos: contagem[nome] ?? 0 }))
						: todos.map((nome) => ({ nome, status: banidos.has(nome) ? "banido" : "livre", time: banidos.get(nome) })),
			});
	} else if (mix.status === "jogando") {
		key = "mix_jogando";
		actions = { "mix:finish": m("finish"), "mix:cancel": m("cancel") };
		png = () =>
			canvas.renderMatch({ estilo: cfg.visual?.partida,
				numero: mix.numero,
				mapa: mix.mapa,
				status: "EM JOGO",
				red: slots("red"),
				blue: slots("blue"),
				ladoRed: mix.ladoRed,
				ladosTrocados: mix.ladosTrocados,
				forcaRed: tv._forcaRed,
				forcaBlue: tv._forcaBlue,
				calls: mix.calls,
			});
	} else if (mix.status === "resultado") {
		key = "mix_finalizar";
		const b = buscas.get(String(mix._id));
		const prox = b?.proximaEm ? `<t:${Math.floor(b.proximaEm / 1000)}:R>` : "em instantes";
		const ate = b?.inicio ? `<t:${Math.floor((b.inicio + BUSCA.limiteMs) / 1000)}:t>` : "1h";
		vars.tentativa = String(b?.tentativa ?? 0);
		vars.proxima_busca = prox;
		vars.busca_ate = ate;
		vars.status_resultado =
			!b || b.buscando
				? `${getEmoji("buscar")} Procurando a partida na Riot… assim que eu achar, aplico os pontos e posto o resultado.`
				: b.desistiu
					? `${getEmoji("alerta")} ${b.motivo ?? "Não encontrei a partida."}\n-# Parei de tentar sozinho. Use **Buscar agora**, ou a staff registra só o vencedor.`
					: `${getEmoji("carregando")} ${b.motivo ?? "Ainda não apareceu."}\n-# Tento de novo sozinho ${prox} (tentativa ${b.tentativa}, procuro até ${ate}). Achou = pontos aplicados na hora. Se a partida ainda está rolando, use **Voltar (ainda jogando)**.`;
		actions = {
			"mix:retry": { ...m("retry"), disabled: !!b?.buscando },
			"mix:back": m("back"),
			"mix:win_red": m("win:red"),
			"mix:win_blue": m("win:blue"),
			"mix:cancel": m("cancel"),
		};
		png = () =>
			canvas.renderMatch({ estilo: cfg.visual?.partida,
				numero: mix.numero,
				mapa: mix.mapa,
				status: "BUSCANDO RESULTADO",
				red: slots("red"),
				blue: slots("blue"),
				ladoRed: mix.ladoRed,
				ladosTrocados: mix.ladosTrocados,
				forcaRed: tv._forcaRed,
				forcaBlue: tv._forcaBlue,
			});
	} else if (mix.status === "encerrado") {
		key = "mix_encerrado";
		actions = { "mix:profile": { customId: "valorant:q:profile" }, "mix:ranking": { customId: "valorant:q:ranking" } };
		const fin = await finalData(mix, map);
		Object.assign(vars, fin.vars);
		fileName = "resultado.png";
		png = fin.match ? () => canvas.renderResult(resultCanvasData(mix, fin.match, map)) : null;
	} else {
		key = "mix_cancelado";
		vars.cancelado_por = mix.encerradoPor ? `<@${mix.encerradoPor}>` : "staff";
	}

	vars.imagem = `attachment://${fileName}`;
	const { components, usesImage } = renderTemplate(key, cfg, vars, { actions, selects });
	const files = usesImage && png ? [new AttachmentBuilder(await png(), { name: fileName })] : [];
	return { components, files, flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

function resultCanvasData(mix, m, map) {
	const toTeam = (teamId) =>
		m.jogadores
			.filter((j) => j.time === teamId)
			.map((j) => {
				const p = j.userId ? map.get(j.userId) : null;
				return {
					nome: p?.username ?? j.nome,
					riot: p?.riot ? perfil.nomeRiot(p.riot) : `${j.nome}#${j.tag}`,
					avatar: p?.avatar ?? null,
					card: p?._card?.wide ?? null,
					agentIcon: j.agente?.icone ?? (j.agente?.id ? agentIcon(j.agente.id) : null),
					tierIcon: j.tier ? tierIcon(j.tier) : null,
					k: j.kills,
					d: j.deaths,
					a: j.assists,
					acs: j.acs,
					delta: j.eloDelta,
					mvp: j.mvp,
				};
			});
	const rr = m.modo === "manual" ? "Red" : (mix.riotRed ?? "Red");
	const rb = rr === "Red" ? "Blue" : "Red";
	return {
		numero: mix.numero,
		mapa: m.mapa?.nome ?? mix.mapa ?? "Mapa",
		placar: { red: m.times.find((t) => t.id === rr)?.rounds ?? 0, blue: m.times.find((t) => t.id === rb)?.rounds ?? 0 },
		vencedor: !m.vencedor ? null : m.vencedor === rr ? "red" : "blue",
		duracaoMin: m.duracaoMs ? Math.round(m.duracaoMs / 60000) : null,
		manual: m.modo === "manual",
		red: toTeam(rr),
		blue: toTeam(rb),
	};
}

async function finalData(mix, map) {
	const ValorantMatch = require("../../models/ValorantMatch");
	const doc = mix.partidaId ? await ValorantMatch.findById(mix.partidaId).lean() : null;
	if (!doc) return { vars: { vencedor: mix.vencedor ? TEAM_NOME[mix.vencedor] : "—", perdedor: "—", placar: "—", mvp: "—", mvp_acs: 0, duracao: "—", resumo_pontos: "" }, match: null };
	const m = matches.serializeMatch(doc);
	const mvp = m.jogadores.find((j) => j.mvp);
	const rr = m.modo === "manual" ? "Red" : (mix.riotRed ?? "Red");
	const rb = rr === "Red" ? "Blue" : "Red";
	const venc = !m.vencedor ? null : m.vencedor === rr ? "red" : "blue";
	return {
		match: m,
		vars: {
			vencedor: venc ? TEAM_NOME[venc] : "Empate",
			perdedor: venc ? TEAM_NOME[venc === "red" ? "blue" : "red"] : "Empate",
			placar: m.modo === "manual" ? "sem placar" : `${m.times.find((t) => t.id === rr)?.rounds ?? 0} : ${m.times.find((t) => t.id === rb)?.rounds ?? 0}`,
			aviso: mix.avisoResultado ? `-# ${getEmoji("alerta")} ${mix.avisoResultado}` : "",
			mapa: m.mapa.nome,
			mvp: mvp?.userId ? `<@${mvp.userId}>` : (mvp?.nome ?? "—"),
			mvp_acs: mvp?.acs ?? 0,
			duracao: m.duracaoMs ? `${Math.round(m.duracaoMs / 60000)} min` : "—",
			resumo_pontos: m.jogadores
				.filter((j) => j.userId)
				.map((j) => `<@${j.userId}> ${j.eloDelta > 0 ? "+" : ""}${j.eloDelta}`)
				.join(" · "),
		},
	};
}

function refreshMix(client, mixId) {
	scheduleRefresh(`m:${mixId}`, async () => {
		const mix = await getMix(mixId);
		if (!mix?.messageId) return;
		const guild = client.guilds.cache.get(mix.guildId);
		const channel = await canalPorId(guild, mix.channelId);
		if (!channel) return;
		if (channel.isThread?.() && channel.archived) await channel.setArchived(false).catch(() => {});
		const cfg = await getConfig(mix.guildId);
		const payload = await buildMixPayload(guild, mix, cfg);
		await channel.messages.edit(mix.messageId, { ...payload, attachments: [] }).catch((e) => log.error(`Mix #${mix.numero}: ${e.message}`));
	}, 150);
}

async function chooseSide(client, mixId, member, escolha) {
	const { mix } = await authorize(mixId, member, "capitao_red");
	return lock(`m:${mixId}`, async () => {
		const atual = await getMix(mixId);
		if (atual.status !== "lados") throw new MixError("O lado já foi escolhido.");
		const ladoRed = escolha === "sorteio" ? (Math.random() < 0.5 ? "ataque" : "defesa") : escolha;
		const $set = { ladoRed, status: "mapa" };
		if (mix.modoMapa === "capitaes") $set.vez = "blue";
		else if (mix.modoMapa === "votacao") {
			const op = [...mix.pool].sort(() => Math.random() - 0.5).slice(0, 3);
			Object.assign($set, { opcoesVoto: op, votacaoAte: new Date(Date.now() + 60_000) });
			setTimeout(() => endVote(client, mixId, null, true).catch(() => {}), 61_000).unref?.();
		} else {
			const mapa = mix.pool[Math.floor(Math.random() * mix.pool.length)];
			Object.assign($set, { mapa });
		}
		await ValorantMix.updateOne({ _id: mixId }, { $set });
		if ($set.mapa) await startGame(client, mixId);
		refreshMix(client, mixId);
		return ladoRed;
	});
}

async function vetoOrVote(client, mixId, member, mapa) {
	const pre = await getMix(mixId);
	if (!pre) throw new MixError("mix_nao_encontrado");
	if (pre.modoMapa === "votacao") {
		await authorize(mixId, member, "jogador");
		return lock(`m:${mixId}`, async () => {
			const mix = await getMix(mixId);
			if (mix.status !== "mapa" || !mix.opcoesVoto.includes(mapa)) throw new MixError("votacao_acabou");
			await ValorantMix.updateOne({ _id: mixId }, { $set: { [`votos.${member.id}`]: mapa } });
			const depois = await getMix(mixId);
			if (Object.keys(depois.votos ?? {}).length >= mix.red.length + mix.blue.length) await endVoteLocked(client, mixId);
			refreshMix(client, mixId);
			return { voto: mapa };
		});
	}
	await authorize(mixId, member, "capitao_vez");
	return lock(`m:${mixId}`, async () => {
		const mix = await getMix(mixId);
		if (mix.status !== "mapa" || !mix.pool.includes(mapa)) throw new MixError("mapa_indisponivel");
		const pool = mix.pool.filter((m) => m !== mapa);
		const $set = { pool, vez: mix.vez === "red" ? "blue" : "red" };
		const $push = { bans: { mapa, time: mix.vez, por: member.id } };
		if (pool.length === 1) Object.assign($set, { mapa: pool[0], vez: null });
		await ValorantMix.updateOne({ _id: mixId }, { $set, $push });
		if ($set.mapa) await startGame(client, mixId);
		refreshMix(client, mixId);
		return { banido: mapa, mapa: $set.mapa ?? null };
	});
}

async function endVoteLocked(client, mixId) {
	const mix = await getMix(mixId);
	if (mix.status !== "mapa" || mix.modoMapa !== "votacao") return null;
	const contagem = {};
	for (const v of Object.values(mix.votos ?? {})) contagem[v] = (contagem[v] ?? 0) + 1;
	const max = Math.max(0, ...Object.values(contagem));
	const empatados = mix.opcoesVoto.filter((m) => (contagem[m] ?? 0) === max);
	const mapa = empatados[Math.floor(Math.random() * empatados.length)];
	await ValorantMix.updateOne({ _id: mixId }, { $set: { mapa } });
	await startGame(client, mixId);
	return mapa;
}

async function endVote(client, mixId, member, auto = false) {
	if (!auto) await authorize(mixId, member, "staff");
	return lock(`m:${mixId}`, async () => {
		const mapa = await endVoteLocked(client, mixId);
		refreshMix(client, mixId);
		return mapa;
	});
}

async function startGame(client, mixId) {
	const mix = await getMix(mixId);
	const cfg = await getConfig(mix.guildId);
	const guild = client.guilds.cache.get(mix.guildId);
	const calls = { red: null, blue: null };
	if (cfg.mix.criarCanaisVoz && guild) {
		for (const team of ["red", "blue"]) {
			try {
				const ch = await guild.channels.create({
					name: `${team === "red" ? "🅰️ Time A" : "🅱️ Time B"} · Mix #${mix.numero}`,
					type: ChannelType.GuildVoice,
					parent: cfg.canais.categoriaPartidas ?? undefined,
					userLimit: mix.tamanho,
					permissionOverwrites: [
						{ id: guild.id, deny: [PermissionFlagsBits.Connect] },
						...mix[team].map((id) => ({ id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak] })),
						...(cfg.cargos.staff ? [{ id: cfg.cargos.staff, allow: [PermissionFlagsBits.Connect] }] : []),
					],
				});
				calls[team] = ch.id;
				if (cfg.mix.moverJogadores) {
					for (const id of mix[team]) {
						const member = await guild.members.fetch(id).catch(() => null);
						if (member?.voice?.channelId) await member.voice.setChannel(ch).catch(() => {});
					}
				}
			} catch (e) {
				log.warn(`Mix #${mix.numero}: não foi possível criar a call (${e.message}). Dê ao bot "Gerenciar canais" e "Mover membros".`);
			}
		}
	}
	await ValorantMix.updateOne({ _id: mixId }, { $set: { status: "jogando", calls, jogoComecouEm: new Date() } });
}

async function swapSides(client, mixId, member) {
	await authorize(mixId, member, "capitao");
	return lock(`m:${mixId}`, async () => {
		const mix = await getMix(mixId);
		if (mix.status !== "jogando") throw new MixError("mix_nao_em_jogo");
		await ValorantMix.updateOne({ _id: mixId }, { $set: { ladosTrocados: !mix.ladosTrocados } });
		refreshMix(client, mixId);
	});
}

const BUSCA = {
	minPartidaMs: 10 * 60_000,
	intervaloMs: 90_000,
	tentativasRapidas: 10,
	intervaloLentoMs: 5 * 60_000,
	limiteMs: 60 * 60_000,
	minEntreManuais: 20_000,
};
const buscas = new Map();

function pararBusca(mixId) {
	const b = buscas.get(String(mixId));
	if (b?.timer) clearTimeout(b.timer);
	buscas.delete(String(mixId));
}

const timeDoJogador = (j) => j?.team_id ?? j?.team ?? null;

async function findMatch(mix, cfg, { fresh = false, meta = {} } = {}) {
	const ValorantMatch = require("../../models/ValorantMatch");
	const players = await ValorantPlayer.find({ guildId: mix.guildId, userId: { $in: [...mix.red, ...mix.blue] } }).lean();
	const puuidDe = new Map(players.filter((p) => p.riot?.puuid).map((p) => [p.userId, p.riot.puuid]));
	const redP = new Set(mix.red.map((id) => puuidDe.get(id)).filter(Boolean));
	const blueP = new Set(mix.blue.map((id) => puuidDe.get(id)).filter(Boolean));
	const todos = new Set([...redP, ...blueP]);
	if (!todos.size) return null;
	const minimo = Math.min(cfg.elo.minimoVinculados, todos.size);
	const teste = mix.tamanho < 2;
	const desde = new Date(mix.jogoComecouEm ?? mix.iniciadoEm).getTime() - 10 * 60_000;

	let melhor = null;
	const vistos = new Set();
	const fontes = [mix.red[0], mix.blue[0], ...mix.red.slice(1), ...mix.blue.slice(1)];
	for (const userId of fontes.slice(0, 3)) {
		const p = players.find((x) => x.userId === userId);
		if (!p?.riot?.puuid) continue;
		let lista;
		try {
			lista = await henrik.getRecentCustoms(p.riot.regiao ?? cfg.regiao, p.riot.puuid, 5, "pc", { fresh });
		} catch (e) {
			if (e.status === 404) continue;
			throw e;
		}
		const exp = henrik.listExpiry(p.riot.regiao ?? cfg.regiao, p.riot.puuid);
		if (exp) meta.cacheAte = Math.min(meta.cacheAte ?? exp, exp);
		for (const raw of lista) {
			const id = raw?.metadata?.match_id;
			if (!id || vistos.has(id)) continue;
			vistos.add(id);
			const started = new Date(raw?.metadata?.started_at ?? 0).getTime();
			if (started < desde) continue;
			const jogadores = raw?.players ?? [];
			const presentes = jogadores.filter((x) => todos.has(x.puuid)).length;
			if (presentes < minimo) continue;
			const naoConta = matches.motivoNaoConta(raw, { teste });
			if (naoConta) {
				meta.ignorada = naoConta;
				continue;
			}
			if (await ValorantMatch.exists({ guildId: mix.guildId, matchId: id })) continue;
			const mapaOk = mix.mapa && raw?.metadata?.map?.name === mix.mapa;
			const score = presentes + (mapaOk ? 0.5 : 0);
			if (!melhor || score > melhor.score) melhor = { raw, score, presentes };
		}
		if (melhor && melhor.presentes === todos.size) break;
	}
	if (!melhor) return null;

	const conta = (set, team) => (melhor.raw.players ?? []).filter((x) => set.has(x.puuid) && timeDoJogador(x) === team).length;
	const redEmRed = conta(redP, "Red") + conta(blueP, "Blue");
	const redEmBlue = conta(redP, "Blue") + conta(blueP, "Red");
	const riotRed = redEmBlue > redEmRed ? "Blue" : "Red";
	const fora = Math.min(redEmRed, redEmBlue);
	const aviso = fora
		? `${fora} jogador(es) jogaram no time diferente do mix. Os pontos seguem quem jogou junto de verdade.`
		: melhor.presentes < todos.size
			? `${todos.size - melhor.presentes} jogador(es) vinculados do mix não estavam na partida.`
			: null;
	return { matchId: melhor.raw.metadata.match_id, riotRed, aviso: teste ? `${getEmoji("teste")} Mix de teste (1v1).${aviso ? ` ${aviso}` : ""}` : aviso, raw: melhor.raw, minimo, teste };
}

async function searchResult(client, mixId, { fresh = false } = {}) {
	const key = String(mixId);
	const mix = await getMix(mixId);
	if (!mix || mix.status !== "resultado") return pararBusca(mixId);
	const b = buscas.get(key) ?? { tentativa: 0 };
	b.inicio ??= new Date(mix.finalizadoEm ?? Date.now()).getTime();
	if (b.buscando) return;
	if (b.timer) clearTimeout(b.timer);
	Object.assign(b, { buscando: true, timer: null, proximaEm: null, desistiu: false, tentativa: b.tentativa + 1, ultimaEm: Date.now() });
	buscas.set(key, b);
	refreshMix(client, mixId);

	const cfg = await getConfig(mix.guildId);
	let found = null;
	let fatal = false;
	const meta = {};
	try {
		found = await findMatch(mix, cfg, { fresh, meta });
		b.motivo = found
			? null
			: meta.ignorada
				? `Achei uma personalizada de vocês, mas ela não conta: ${meta.ignorada} Joguem no modo Padrão (2v2 a 5v5).`
				: "A Riot ainda não publicou a partida (costuma levar alguns minutos depois do fim).";
	} catch (e) {
		b.motivo = e.message;
		fatal = e instanceof henrik.HenrikError && e.status >= 400 && e.status < 500 && ![404, 408, 429].includes(e.status);
	}
	b.buscando = false;

	if (found) {
		try {
			await aplicarResultado(client, mixId, found);
			return;
		} catch (e) {
			b.motivo = e.message;
			fatal = true;
		}
	}

	const padrao = b.tentativa < BUSCA.tentativasRapidas ? BUSCA.intervaloMs : BUSCA.intervaloLentoMs;
	const espera = meta.cacheAte ? Math.min(padrao, Math.max(BUSCA.minEntreManuais, meta.cacheAte - Date.now() + 3_000)) : padrao;
	if (!fatal && Date.now() + espera <= b.inicio + BUSCA.limiteMs) {
		b.proximaEm = Date.now() + espera;
		b.timer = setTimeout(() => searchResult(client, mixId, { fresh: true }).catch((e) => log.error("Busca automática falhou:", e)), espera);
		b.timer.unref?.();
	} else {
		b.desistiu = true;
	}
	refreshMix(client, mixId);
}

async function aplicarResultado(client, mixId, found) {
	const mix = await lock(`m:${mixId}`, async () => {
		const atual = await getMix(mixId);
		if (atual.status !== "resultado") throw new MixError("mix_sem_resultado");
		const m = await matches.importMatch(atual.guildId, found.matchId, atual.finalizadoPor ?? atual.criadoPor, { raw: found.raw, minimo: found.minimo, teste: found.teste });
		const venc = !m.vencedor ? null : m.vencedor === found.riotRed ? "red" : "blue";
		await ValorantMix.updateOne(
			{ _id: mixId },
			{
				$set: {
					status: "encerrado",
					partidaId: m.id,
					henrikMatchId: found.matchId,
					riotRed: found.riotRed,
					avisoResultado: found.aviso,
					vencedor: venc,
					mapa: m.mapa.nome,
					encerradoPor: atual.finalizadoPor ?? null,
					encerradoEm: new Date(),
				},
			}
		);
		return getMix(mixId);
	});
	pararBusca(mixId);
	log.ok(`Mix #${mix.numero} (${mix.guildId}): resultado aplicado automaticamente (${found.matchId}).`);
	refreshMix(client, mixId);
	cleanup(client, mix);
	postResult(client, mix);
	return mix;
}

async function finish(client, mixId, member) {
	await authorize(mixId, member, "capitao");
	await lock(`m:${mixId}`, async () => {
		const mix = await getMix(mixId);
		if (!["jogando", "resultado"].includes(mix.status)) throw new MixError("mix_nao_em_jogo");
		const cfg = await getConfig(mix.guildId);
		const comecou = new Date(mix.jogoComecouEm ?? mix.iniciadoEm).getTime();
		if (mix.status === "jogando" && !isStaff(member, cfg) && Date.now() - comecou < BUSCA.minPartidaMs) {
			throw new MixError("partida_cedo", {
				inicio: `<t:${Math.floor(comecou / 1000)}:R>`,
				liberado: `<t:${Math.floor((comecou + BUSCA.minPartidaMs) / 1000)}:R>`,
			});
		}
		await ValorantMix.updateOne({ _id: mixId }, { $set: { status: "resultado", finalizadoPor: member.id, finalizadoEm: new Date() } });
	});
	pararBusca(mixId);
	await searchResult(client, mixId, { fresh: true });
}

async function buscarAgora(client, mixId, member) {
	await authorize(mixId, member, "capitao");
	const mix = await getMix(mixId);
	if (mix?.status !== "resultado") throw new MixError("mix_sem_resultado");
	const b = buscas.get(String(mixId));
	if (b?.buscando) return { ocupado: true };
	if (b?.ultimaEm && Date.now() - b.ultimaEm < BUSCA.minEntreManuais) return { cedo: Math.ceil((BUSCA.minEntreManuais - (Date.now() - b.ultimaEm)) / 1000) };
	if (b?.desistiu) Object.assign(b, { tentativa: 0, inicio: Date.now() });
	await searchResult(client, mixId, { fresh: true });
	return {};
}

async function removerFila(queue, motivo) {
	await ValorantQueue.deleteOne({ _id: queue._id });
	ultimoEntrou.delete(`${queue.guildId}:${queue.channelId}`);
	log.info(`Fila do canal ${queue.channelId} (${queue.guildId}) removida: ${motivo}.`);
}

async function mensagensApagadas(guildId, channelId, ids) {
	if (!guildId || !ids?.length) return;
	const filas = await ValorantQueue.find({ guildId, channelId, messageId: { $in: ids } }).lean();
	for (const q of filas) await removerFila(q, "a mensagem foi apagada");
	await ValorantMix.updateMany({ guildId, channelId, messageId: { $in: ids } }, { $set: { messageId: null } });
}

async function canalApagado(guildId, channelId) {
	const filas = await ValorantQueue.find({ guildId, channelId }).lean();
	for (const q of filas) await removerFila(q, "o canal foi apagado");
	await ValorantMix.updateMany({ guildId, channelId }, { $set: { messageId: null } });
}

async function conferirFilas(client) {
	const filas = await ValorantQueue.find({}).lean();
	let removidas = 0;
	for (const q of filas) {
		const guild = client.guilds.cache.get(q.guildId);
		if (!guild) continue;
		const channel = guild.channels.cache.get(q.channelId);
		let existe = !!(channel && q.messageId);
		if (existe) {
			try {
				await channel.messages.fetch({ message: q.messageId, cache: false });
			} catch (e) {
				if (e.code === 10008 || e.code === 10003) existe = false;
			}
		}
		if (!existe) {
			await removerFila(q, channel ? "a mensagem não existe mais" : "o canal não existe mais");
			removidas++;
		}
	}
	if (removidas) log.info(`${removidas} fila(s) sem mensagem removida(s).`);
}

async function retomarBuscas(client) {
	const pendentes = await ValorantMix.find({ status: "resultado" }, { _id: 1 }).lean();
	pendentes.forEach((m, i) => {
		const t = setTimeout(() => searchResult(client, m._id).catch((e) => log.error("Retomar busca falhou:", e)), 5_000 + i * 3_000);
		t.unref?.();
	});
	if (pendentes.length) log.info(`Retomando a busca de resultado de ${pendentes.length} mix(es).`);
}

async function backToGame(client, mixId, member) {
	await authorize(mixId, member, "capitao");
	await ValorantMix.updateOne({ _id: mixId, status: "resultado" }, { $set: { status: "jogando" } });
	pararBusca(mixId);
	refreshMix(client, mixId);
}

async function cleanup(client, mix) {
	const guild = client.guilds.cache.get(mix.guildId);
	if (!guild) return;
	const cfg = await getConfig(mix.guildId);
	const lobby = cfg.canais.lobbyVoz ? guild.channels.cache.get(cfg.canais.lobbyVoz) : null;
	for (const team of ["red", "blue"]) {
		const id = mix.calls?.[team];
		const ch = id ? guild.channels.cache.get(id) : null;
		if (!ch) continue;
		if (lobby) for (const m of ch.members?.values?.() ?? []) await m.voice.setChannel(lobby).catch(() => {});
		setTimeout(() => ch.delete("Mix encerrado").catch(() => {}), lobby ? 5_000 : 60_000).unref?.();
	}
}

async function postResult(client, mix) {
	const cfg = await getConfig(mix.guildId);
	const guild = client.guilds.cache.get(mix.guildId);
	const ch = cfg.canais.resultados ? guild?.channels.cache.get(cfg.canais.resultados) : null;
	if (!ch || ch.id === mix.channelId) return;
	const payload = await buildMixPayload(guild, mix, cfg);
	await ch.send(payload).catch((e) => log.warn(`Não foi possível postar no canal de resultados: ${e.message}`));
}

const confirmResult = (client, mixId, member) => buscarAgora(client, mixId, member);

async function manualWin(client, mixId, member, vencedor) {
	await authorize(mixId, member, "staff");
	const mix = await lock(`m:${mixId}`, async () => {
		const atual = await getMix(mixId);
		if (!["jogando", "resultado"].includes(atual.status)) throw new MixError("mix_nao_em_jogo");
		const m = await matches.applyManualResult(atual.guildId, atual, vencedor, member.id);
		await ValorantMix.updateOne({ _id: mixId }, { $set: { status: "encerrado", partidaId: m.id, vencedor, encerradoPor: member.id, encerradoEm: new Date() } });
		return getMix(mixId);
	});
	pararBusca(mixId);
	refreshMix(client, mixId);
	cleanup(client, mix);
	postResult(client, mix);
	return mix;
}

async function cancelMix(client, mixId, member, { byPanel = false } = {}) {
	if (!byPanel) await authorize(mixId, member, "staff");
	const mix = await lock(`m:${mixId}`, async () => {
		const atual = await getMix(mixId);
		if (!atual || !ACTIVE.includes(atual.status)) throw new MixError("mix_terminou");
		await ValorantMix.updateOne({ _id: mixId }, { $set: { status: "cancelado", encerradoPor: member?.id ?? null, encerradoEm: new Date() } });
		return getMix(mixId);
	});
	pararBusca(mixId);
	refreshMix(client, mixId);
	cleanup(client, mix);
	return mix;
}

module.exports = {
	MixError,
	TEAM_NOME,
	isStaff,
	isOwner,
	getQueue,
	buildQueuePayload,
	refreshQueue,
	publishQueue,
	join,
	entradaPng,
	switchTeam,
	leave,
	balanceQueue,
	setSize,
	clearQueue,
	startMix,
	buildMixPayload,
	refreshMix,
	chooseSide,
	vetoOrVote,
	endVote,
	swapSides,
	finish,
	BUSCA,
	buscarAgora,
	retomarBuscas,
	mensagensApagadas,
	canalApagado,
	conferirFilas,
	searchResult,
	backToGame,
	confirmResult,
	manualWin,
	cancelMix,
	ACTIVE,
};
