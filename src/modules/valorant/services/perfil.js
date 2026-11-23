const crypto = require("node:crypto");
const { createCanvas, loadImage } = require("@napi-rs/canvas");
const ValorantPerfil = require("../models/ValorantPerfil");
const ValorantBackground = require("../models/ValorantBackground");
const { baixarImagem, ImagemError } = require("../../../utils/imagem-segura");
const { ESTILOS } = require("../models/ValorantPerfil");
const { cardImage } = require("./assets");
const vip = require("../../../services/vip");

const CARDS_URL = "https://valorant-api.com/v1/playercards?language=pt-BR";
const CARDS_TTL = 12 * 60 * 60_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CARD_URL_RE = /^https?:\/\/media\.valorant-api\.com\/playercards\/([0-9a-f-]{36})\/(?:smallart|wideart|largeart|displayicon)\.png(?:\?.*)?$/i;

const ESTILO_NOMES = { classico: "Clássico", vitrine: "Vitrine", minimal: "Minimal" };

class PerfilError extends Error {}

let catalogo = null;
let carregando = null;

const semAcento = (s) =>
	String(s ?? "")
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.trim();

async function getCards() {
	if (catalogo && Date.now() - catalogo.at < CARDS_TTL) return catalogo.list;
	carregando ??= (async () => {
		try {
			const res = await fetch(CARDS_URL, { signal: AbortSignal.timeout(10_000) });
			if (!res.ok) throw new Error(`valorant-api ${res.status}`);
			const { data } = await res.json();
			const list = (data ?? [])
				.filter((c) => c?.uuid && c.largeArt)
				.map((c) => ({ uuid: c.uuid.toLowerCase(), nome: c.displayName ?? "Card", busca: semAcento(c.displayName) }));
			catalogo = { list, at: Date.now() };
			return list;
		} finally {
			carregando = null;
		}
	})();
	try {
		return await carregando;
	} catch (e) {
		if (catalogo) return catalogo.list;
		throw new PerfilError(`Não consegui carregar a lista de cards do Valorant agora (${e.message}). Tente de novo em instantes.`);
	}
}

async function searchCards(query) {
	const list = await getCards();
	const q = semAcento(query);
	if (!q) return list.slice(0, 25);
	const starts = [];
	const has = [];
	for (const c of list) {
		if (c.busca.startsWith(q)) starts.push(c);
		else if (c.busca.includes(q)) has.push(c);
		if (starts.length >= 25) break;
	}
	return [...starts, ...has].slice(0, 25);
}

async function resolveCard(input) {
	const raw = String(input ?? "").trim();
	if (!raw) throw new PerfilError("Escolha um card da lista.");
	const list = await getCards();
	const byUuid = (u) => list.find((c) => c.uuid === u.toLowerCase());

	const url = raw.match(CARD_URL_RE);
	if (url) {
		const c = byUuid(url[1]);
		if (c) return c;
		throw new PerfilError("Essa imagem não é de um card do Valorant.");
	}
	if (/^https?:\/\//i.test(raw)) throw new PerfilError("Só são aceitos cards do jogo. Escolha pelo nome na lista ou use a URL oficial do card (media.valorant-api.com).");
	if (UUID_RE.test(raw)) {
		const c = byUuid(raw);
		if (c) return c;
	}
	const q = semAcento(raw);
	const exatos = list.filter((c) => c.busca === q);
	if (exatos.length) return exatos[0];
	const parecidos = list.filter((c) => c.busca.includes(q));
	if (parecidos.length === 1) return parecidos[0];
	if (parecidos.length > 1) throw new PerfilError(`Encontrei ${parecidos.length} cards com "${raw}". Escolha um da lista de sugestões.`);
	throw new PerfilError(`Nenhum card do Valorant chamado "${raw}". Escolha um da lista de sugestões.`);
}

async function cardPadraoId() {
	const { getPadrao } = require("./config");
	return (await getPadrao()).cardPadrao?.uuid ?? null;
}

async function getPerfil(userId) {
	const [doc, vips, padrao] = await Promise.all([ValorantPerfil.findOne({ userId }).lean(), vip.vipSet(), cardPadraoId()]);
	return { userId, estilo: doc?.estilo ?? "classico", card: doc?.card ?? null, esconderTag: doc?.esconderTag ?? false, vip: vips.has(userId), padrao };
}

async function getPerfis(userIds) {
	const [docs, vips, padrao] = await Promise.all([ValorantPerfil.find({ userId: { $in: userIds } }).lean(), vip.vipSet(), cardPadraoId()]);
	const porId = new Map(docs.map((d) => [d.userId, d]));
	return new Map(userIds.map((id) => [id, { userId: id, estilo: porId.get(id)?.estilo ?? "classico", card: porId.get(id)?.card ?? null, esconderTag: porId.get(id)?.esconderTag ?? false, vip: vips.has(id), padrao }]));
}

async function setEsconderTag(userId, esconderTag) {
	await ValorantPerfil.updateOne({ userId }, { $set: { esconderTag: !!esconderTag } }, { upsert: true });
}

function nomeRiot(riot, pref) {
	if (!riot?.nome) return "";
	return pref?.esconderTag || !riot.tag ? riot.nome : `${riot.nome}#${riot.tag}`;
}

async function setCard(userId, card) {
	await ValorantPerfil.updateOne({ userId }, { $set: { card: card ? { tipo: "jogo", uuid: card.uuid, nome: card.nome } : null } }, { upsert: true });
	await ValorantBackground.deleteOne({ userId });
}

const TAMANHOS = { large: [536, 1280], wide: [904, 256] };
const ESPERA_MS = 20_000;
const MAX_SIMULTANEOS = 3;
const ultimoEnvio = new Map();
let emAndamento = 0;

async function recortar(image, [w, h]) {
	const c = createCanvas(w, h);
	const ctx = c.getContext("2d");
	ctx.fillStyle = "#0A0E13";
	ctx.fillRect(0, 0, w, h);
	const s = Math.max(w / image.width, h / image.height);
	const dw = image.width * s;
	const dh = image.height * s;
	ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
	return c.encode("jpeg", 88);
}

async function setImagem(userId, url) {
	const espera = (ultimoEnvio.get(userId) ?? 0) + ESPERA_MS - Date.now();
	if (espera > 0) throw new PerfilError(`Calma! Espere ${Math.ceil(espera / 1000)}s para enviar outra imagem.`);
	if (emAndamento >= MAX_SIMULTANEOS) throw new PerfilError("Muitas imagens sendo processadas agora. Tente de novo em alguns segundos.");
	ultimoEnvio.set(userId, Date.now());
	emAndamento++;
	try {
		let baixada;
		try {
			baixada = await baixarImagem(url);
		} catch (e) {
			if (e instanceof ImagemError) throw new PerfilError(e.message);
			throw e;
		}
		let image;
		try {
			image = await loadImage(baixada.buffer);
		} catch {
			throw new PerfilError("Não consegui abrir essa imagem (arquivo corrompido ou formato não suportado).");
		}
		const [large, wide] = await Promise.all([recortar(image, TAMANHOS.large), recortar(image, TAMANHOS.wide)]);
		const hash = crypto.createHash("sha1").update(large).update(wide).digest("hex").slice(0, 16);
		const origem = (() => {
			const u = new URL(baixada.url);
			return `${u.origin}${u.pathname}`.slice(0, 300);
		})();
		await ValorantBackground.updateOne({ userId }, { $set: { hash, large, wide, origem, largura: baixada.largura, altura: baixada.altura } }, { upsert: true });
		await ValorantPerfil.updateOne({ userId }, { $set: { card: { tipo: "imagem", uuid: null, hash, nome: "Imagem personalizada" } } }, { upsert: true });
		return { nome: "Imagem personalizada", hash };
	} finally {
		emAndamento--;
	}
}

const fundoCache = new Map();
async function lerFundo(ref) {
	const m = /^bg:\/\/(\d{17,20})\/([0-9a-f]{16})\/(large|wide)$/.exec(String(ref));
	if (!m) return null;
	const hit = fundoCache.get(ref);
	if (hit) return hit;
	const doc = await ValorantBackground.findOne({ userId: m[1], hash: m[2] }, { [m[3]]: 1 }).lean();
	const buf = doc?.[m[3]] ? Buffer.from(doc[m[3]].buffer ?? doc[m[3]]) : null;
	if (buf) {
		if (fundoCache.size > 200) fundoCache.delete(fundoCache.keys().next().value);
		fundoCache.set(ref, buf);
	}
	return buf;
}

async function setEstilo(userId, estilo) {
	if (!ESTILOS.includes(estilo)) throw new PerfilError("Estilo inválido.");
	await ValorantPerfil.updateOne({ userId }, { $set: { estilo } }, { upsert: true });
}

function cardDoJogador(perfil, riotCardId) {
	if (perfil?.vip && perfil.card?.tipo === "imagem" && perfil.card.hash && perfil.userId) {
		const base = `bg://${perfil.userId}/${perfil.card.hash}`;
		return { id: `imagem:${perfil.card.hash}`, large: `${base}/large`, wide: `${base}/wide`, escolhido: true };
	}
	const id = perfil?.vip ? (perfil.card?.uuid ?? riotCardId ?? perfil.padrao) : perfil?.padrao;
	return id ? { id, large: cardImage(id, "large"), wide: cardImage(id, "wide"), escolhido: !!(perfil?.vip && perfil.card) } : null;
}

module.exports = { PerfilError, ESTILOS, ESTILO_NOMES, getCards, searchCards, resolveCard, getPerfil, getPerfis, setCard, setImagem, lerFundo, setEstilo, setEsconderTag, nomeRiot, cardDoJogador };
