const { createCanvas } = require("@napi-rs/canvas");
const K = require("./kit");
const { mapSplash, mapUuid, tierIcon } = require("../services/assets");

const { W, H, body, title } = K;
const MEDALHAS = ["#F5C451", "#C9D1D9", "#D08A4E"];

const TEMAS = {
	tatico: {
		bg: "#0F1923",
		painel: "#16222E",
		painel2: "#1D2B39",
		linha: "rgba(236,232,225,0.16)",
		texto: "#ECE8E1",
		fraco: "rgba(236,232,225,0.55)",
		red: "#FF4655",
		blue: "#3DB2FF",
		verde: "#3CCB8A",
		corte: 16,
		raio: 0,
		maiusculo: true,
		overlay: "rgba(15,25,35,0.78)",
	},
	poster: {
		bg: "#ECE8E1",
		painel: "#F7F4EE",
		painel2: "#E0DAD0",
		linha: "#0F1923",
		texto: "#0F1923",
		fraco: "rgba(15,25,35,0.62)",
		red: "#FF4655",
		blue: "#1F5FBF",
		verde: "#1E8F5A",
		corte: 0,
		raio: 0,
		maiusculo: true,
		overlay: "rgba(236,232,225,0.55)",
	},
	limpo: {
		bg: "#111317",
		painel: "#1A1D23",
		painel2: "#23272F",
		linha: "rgba(255,255,255,0)",
		texto: "#F3F4F6",
		fraco: "#9CA3AF",
		red: "#FF4655",
		blue: "#3DB2FF",
		verde: "#34D399",
		corte: 0,
		raio: 18,
		maiusculo: false,
		overlay: "rgba(17,19,23,0.82)",
	},
};
const tema = (nome) => TEMAS[nome] ?? TEMAS.tatico;
const corTime = (T, team) => (team === "blue" ? T.blue : T.red);
const NOME_TIME = { red: "Time A", blue: "Time B" };
const media = (l) => (l.length ? Math.round(l.reduce((a, p) => a + (p.elo ?? 0), 0) / l.length) : 0);
const cx = (T, s) => (T.maiusculo ? String(s ?? "").toUpperCase() : String(s ?? ""));

function novo(nomeTema) {
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	return { canvas, ctx, T: tema(nomeTema) };
}

function caminho(ctx, T, x, y, w, h, corte = T.corte) {
	ctx.beginPath();
	if (corte) {
		const c = Math.min(corte, w / 3, h / 3);
		ctx.moveTo(x + c, y);
		ctx.lineTo(x + w, y);
		ctx.lineTo(x + w, y + h - c);
		ctx.lineTo(x + w - c, y + h);
		ctx.lineTo(x, y + h);
		ctx.lineTo(x, y + c);
		ctx.closePath();
	} else if (T.raio) ctx.roundRect(x, y, w, h, Math.min(T.raio, w / 2, h / 2));
	else ctx.rect(x, y, w, h);
}

function caixa(ctx, T, x, y, w, h, { fill = T.painel, borda, lw, corte } = {}) {
	caminho(ctx, T, x, y, w, h, corte);
	if (fill) {
		ctx.fillStyle = fill;
		ctx.fill();
	}
	const b = borda ?? (T === TEMAS.poster ? T.linha : T === TEMAS.tatico ? T.linha : null);
	if (b) {
		ctx.strokeStyle = b;
		ctx.lineWidth = lw ?? (T === TEMAS.poster ? 3 : 1);
		ctx.stroke();
	}
}

function texto(ctx, str, x, y, o) {
	K.text(ctx, str, x, y, o);
}
function rotulo(ctx, T, str, x, y, { cor = T.fraco, align = "left", size = 14, maxW } = {}) {
	texto(ctx, cx(T, str), x, y, { font: body(size, 700), color: cor, align, spacing: T.maiusculo ? 3 : 0.2, maxW });
}
function fonteTitulo(T, size) {
	return T === TEMAS.limpo ? body(Math.round(size * 0.62), 800) : title(size, 700);
}
function titulo(ctx, T, str, x, y, size, { cor = T.texto, align = "left", maxW, spacing } = {}) {
	texto(ctx, cx(T, str), x, y, { font: fonteTitulo(T, size), color: cor, align, maxW, spacing: spacing ?? (T === TEMAS.limpo ? -1 : 1) });
}
function tamTitulo(ctx, T, str, maxW, max, min = 24) {
	let s = max;
	for (; s > min; s -= 2) {
		ctx.font = fonteTitulo(T, s);
		if (ctx.measureText(cx(T, str)).width <= maxW) break;
	}
	return s;
}
function tag(ctx, T, str, x, y, { bg = T.texto, cor = T.bg, align = "left", h = 32, size = 14 } = {}) {
	const s = cx(T, str);
	ctx.font = body(size, 800);
	ctx.letterSpacing = T.maiusculo ? "2px" : "0px";
	const w = ctx.measureText(s).width + 28;
	ctx.letterSpacing = "0px";
	const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
	caminho(ctx, T, left, y, w, h, T.corte ? 8 : 0);
	if (T === TEMAS.limpo) {
		ctx.beginPath();
		ctx.roundRect(left, y, w, h, h / 2);
	}
	ctx.fillStyle = bg;
	ctx.fill();
	texto(ctx, s, left + w / 2, y + h / 2 + 1, { font: body(size, 800), color: cor, align: "center", baseline: "middle", spacing: T.maiusculo ? 2 : 0 });
	return w;
}

function fundo(ctx, T, imagem, { escurecer } = {}) {
	ctx.fillStyle = T.bg;
	ctx.fillRect(0, 0, W, H);
	if (imagem) {
		if (T === TEMAS.poster) {
			ctx.save();
			ctx.beginPath();
			ctx.moveTo(W * 0.58, 0);
			ctx.lineTo(W, 0);
			ctx.lineTo(W, H);
			ctx.lineTo(W * 0.44, H);
			ctx.closePath();
			ctx.clip();
			K.cover(ctx, imagem, W * 0.44, 0, W * 0.56, H);
			ctx.fillStyle = "rgba(236,232,225,0.82)";
			ctx.fillRect(0, 0, W, H);
			ctx.restore();
		} else {
			K.cover(ctx, imagem, 0, 0, W, H);
			ctx.fillStyle = escurecer ?? T.overlay;
			ctx.fillRect(0, 0, W, H);
		}
	}
	if (T === TEMAS.tatico) {
		ctx.save();
		ctx.strokeStyle = "rgba(236,232,225,0.035)";
		ctx.lineWidth = 1;
		for (let i = -H; i < W; i += 28) {
			ctx.beginPath();
			ctx.moveTo(i, H);
			ctx.lineTo(i + H, 0);
			ctx.stroke();
		}
		ctx.restore();
		ctx.strokeStyle = "rgba(236,232,225,0.5)";
		ctx.lineWidth = 3;
		for (const [x, y, dx, dy] of [
			[24, 24, 1, 1],
			[W - 24, 24, -1, 1],
			[24, H - 24, 1, -1],
			[W - 24, H - 24, -1, -1],
		]) {
			ctx.beginPath();
			ctx.moveTo(x, y + dy * 36);
			ctx.lineTo(x, y);
			ctx.lineTo(x + dx * 36, y);
			ctx.stroke();
		}
	} else if (T === TEMAS.poster) {
		ctx.strokeStyle = T.linha;
		ctx.lineWidth = 6;
		ctx.strokeRect(18, 18, W - 36, H - 36);
		ctx.save();
		ctx.beginPath();
		ctx.rect(18, 18, W - 36, H - 36);
		ctx.clip();
		ctx.strokeStyle = "rgba(15,25,35,0.08)";
		ctx.lineWidth = 2;
		for (let i = 0; i < 26; i++) {
			ctx.beginPath();
			ctx.moveTo(W - 300 + i * 14, H);
			ctx.lineTo(W + i * 14, H - 300);
			ctx.stroke();
		}
		ctx.restore();
	}
}

function cabecalho(ctx, T, tit, sub, { x = 64 } = {}) {
	if (T === TEMAS.poster) {
		const size = tamTitulo(ctx, T, tit, 980, 120, 60);
		ctx.font = fonteTitulo(T, size);
		ctx.letterSpacing = "1px";
		const tw = ctx.measureText(cx(T, tit)).width;
		ctx.letterSpacing = "0px";
		ctx.fillStyle = T.red;
		ctx.fillRect(18, 40, x - 18 + tw + 36, size * 0.86);
		titulo(ctx, T, tit, x, 40 + size * 0.78, size, { cor: T.bg });
		if (sub) rotulo(ctx, T, sub, x + 2, 40 + size * 0.86 + 34, { cor: T.texto, size: 15, maxW: 1100 });
		return 40 + size * 0.86 + 60;
	}
	if (T === TEMAS.tatico) {
		titulo(ctx, T, tit, x, 118, 96, { maxW: 1100, spacing: 2 });
		ctx.fillStyle = T.red;
		ctx.fillRect(x + 2, 132, 64, 5);
		ctx.fillStyle = T.linha;
		ctx.fillRect(x + 72, 134, 260, 1);
		if (sub) rotulo(ctx, T, sub, x + 2, 166, { size: 14, maxW: 1100 });
		return 196;
	}
	titulo(ctx, T, tit, x, 104, 100, { maxW: 1100 });
	if (sub) texto(ctx, sub, x + 2, 142, { font: body(20, 500), color: T.fraco, maxW: 1100 });
	return 184;
}

function imgNaCaixa(ctx, T, image, x, y, w, h, { alpha = 1, corte } = {}) {
	if (!image) return;
	ctx.save();
	caminho(ctx, T, x, y, w, h, corte);
	ctx.clip();
	ctx.globalAlpha = alpha;
	K.cover(ctx, image, x, y, w, h);
	ctx.restore();
}

function fadeImg(ctx, T, image, x, y, w, h, { alpha = 0.4, de = 0.15, ate = 0.95, corte } = {}) {
	if (!image) return;
	const off = createCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
	const o = off.getContext("2d");
	K.cover(o, image, 0, 0, w, h);
	o.globalCompositeOperation = "destination-in";
	const g = o.createLinearGradient(0, 0, w, 0);
	g.addColorStop(0, "rgba(0,0,0,1)");
	g.addColorStop(de, "rgba(0,0,0,1)");
	g.addColorStop(ate, "rgba(0,0,0,0)");
	g.addColorStop(1, "rgba(0,0,0,0)");
	o.fillStyle = g;
	o.fillRect(0, 0, w, h);
	ctx.save();
	caminho(ctx, T, x, y, w, h, corte);
	ctx.clip();
	ctx.globalAlpha = alpha;
	ctx.drawImage(off, x, y, w, h);
	ctx.restore();
}

function avatar(ctx, T, image, x, y, s, cor) {
	if (T === TEMAS.limpo) {
		K.circleImage(ctx, image, x + s / 2, y + s / 2, s / 2, cor, 3);
		return;
	}
	caixa(ctx, T, x, y, s, s, { fill: T.painel2, borda: cor ?? T.linha, lw: T === TEMAS.poster ? 3 : 2, corte: T.corte ? 10 : 0 });
	imgNaCaixa(ctx, T, image, x + 3, y + 3, s - 6, s - 6, { corte: T.corte ? 8 : 0 });
}

function linhaJogador(ctx, T, imgs, p, x, y, w, h, cor, idx, { direita, extra } = {}) {
	if (!p) {
		ctx.save();
		ctx.setLineDash([8, 7]);
		caminho(ctx, T, x, y, w, h);
		ctx.strokeStyle = T === TEMAS.poster ? "rgba(15,25,35,0.35)" : "rgba(255,255,255,0.16)";
		ctx.lineWidth = 2;
		ctx.stroke();
		ctx.restore();
		rotulo(ctx, T, "Vaga livre", x + w / 2, y + h / 2 + 5, { align: "center", size: 15, cor: T === TEMAS.poster ? "rgba(15,25,35,0.4)" : "rgba(255,255,255,0.3)" });
		return;
	}
	caixa(ctx, T, x, y, w, h, { fill: p.mvp ? `${MEDALHAS[0]}26` : T.painel });
	if (T !== TEMAS.poster) fadeImg(ctx, T, imgs.get(p.card), x, y, w * 0.7, h, { alpha: T === TEMAS.limpo ? 0.22 : 0.32 });
	ctx.fillStyle = cor;
	if (T === TEMAS.limpo) {
		ctx.beginPath();
		ctx.roundRect(x + 10, y + 14, 5, h - 28, 3);
		ctx.fill();
	} else ctx.fillRect(x, y, T === TEMAS.poster ? 12 : 6, h);
	const s = h - 20;
	const ax = x + 34;
	if (idx != null) texto(ctx, String(idx + 1), x + 24, y + h / 2 + 8, { font: fonteTitulo(T, 30), color: T.fraco, align: "center" });
	avatar(ctx, T, imgs.get(p.avatar), ax + 8, y + 10, s, p.capitao ? MEDALHAS[0] : null);
	const nx = ax + s + 26;
	const dirW = direita ?? 200;
	const selo = p.capitao ? ["Capitão", 90] : p.mvp ? ["MVP", 60] : null;
	titulo(ctx, T, p.nome, nx, y + h / 2 + (T === TEMAS.limpo ? 2 : 6), Math.min(44, h * 0.5), { maxW: w - (nx - x) - dirW - (selo?.[1] ?? 0) });
	texto(ctx, p.riot ?? extra ?? "", nx + 1, y + h / 2 + (T === TEMAS.limpo ? 26 : 28), { font: body(14, 600), color: T.fraco, maxW: w - (nx - x) - dirW });
	if (selo) {
		ctx.font = fonteTitulo(T, Math.min(44, h * 0.5));
		const nw = Math.min(ctx.measureText(cx(T, p.nome)).width, w - (nx - x) - dirW - selo[1]);
		tag(ctx, T, selo[0], nx + nw + 12, y + h / 2 - 22, { bg: MEDALHAS[0], cor: "#1b1405", h: 24, size: 11 });
	}
	if (direita == null) {
		const ri = imgs.get(p.tierIcon);
		if (ri) ctx.drawImage(ri, x + w - 176, y + h / 2 - 22, 44, 44);
		titulo(ctx, T, String(p.elo), x + w - 22, y + h / 2 + 10, 46, { align: "right" });
		rotulo(ctx, T, "pts", x + w - 22, y + h / 2 + 28, { align: "right", size: 10 });
	}
}

function cabecaTime(ctx, T, x, y, w, team, info) {
	const cor = corTime(T, team);
	if (T === TEMAS.poster) {
		ctx.fillStyle = cor;
		ctx.fillRect(x, y, w, 54);
		titulo(ctx, T, NOME_TIME[team], x + 18, y + 45, 54, { cor: "#fff" });
		if (info) rotulo(ctx, T, info, x + w - 16, y + 34, { align: "right", cor: "#fff", size: 13 });
		return 66;
	}
	if (T === TEMAS.tatico) {
		ctx.fillStyle = cor;
		ctx.fillRect(x, y, 8, 46);
		titulo(ctx, T, NOME_TIME[team], x + 22, y + 40, 52, { cor });
		if (info) rotulo(ctx, T, info, x + w, y + 32, { align: "right", size: 13 });
		ctx.fillStyle = T.linha;
		ctx.fillRect(x, y + 54, w, 1);
		return 68;
	}
	ctx.beginPath();
	ctx.arc(x + 10, y + 22, 7, 0, Math.PI * 2);
	ctx.fillStyle = cor;
	ctx.fill();
	texto(ctx, NOME_TIME[team], x + 28, y + 31, { font: body(26, 800), color: T.texto });
	if (info) texto(ctx, info, x + w, y + 30, { font: body(16, 600), color: T.fraco, align: "right" });
	return 58;
}

function barraForca(ctx, T, x, y, w, fr, fb) {
	const total = fr + fb;
	const pr = total ? fr / total : 0.5;
	ctx.fillStyle = T.red;
	ctx.fillRect(x, y, w * pr, 8);
	ctx.fillStyle = T.blue;
	ctx.fillRect(x + w * pr, y, w * (1 - pr), 8);
}

function vs(ctx, T, x, y) {
	if (T === TEMAS.poster) {
		ctx.fillStyle = T.texto;
		ctx.fillRect(x - 56, y - 74, 112, 96);
		titulo(ctx, T, "VS", x, y + 8, 96, { cor: T.bg, align: "center" });
		return;
	}
	if (T === TEMAS.tatico) {
		caixa(ctx, T, x - 52, y - 70, 104, 92, { fill: T.bg });
		titulo(ctx, T, "VS", x, y + 4, 90, { align: "center" });
		return;
	}
	ctx.beginPath();
	ctx.arc(x, y - 24, 46, 0, Math.PI * 2);
	ctx.fillStyle = T.painel2;
	ctx.fill();
	texto(ctx, "VS", x, y - 12, { font: body(32, 800), color: T.texto, align: "center" });
}

async function fila(nome, d) {
	const { canvas, ctx, T } = novo(nome);
	const players = [...d.red, ...d.blue];
	const imgs = await K.preload(players.flatMap((p) => [p.avatar, p.tierIcon, p.card]));
	fundo(ctx, T);
	const total = d.tamanho * 2;
	const y0 = cabecalho(ctx, T, "Fila do mix", `${d.servidor} · ${d.tamanho}v${d.tamanho} · ${d.temporada} · próximo: mix #${d.proximoMix}`);
	const cheio = players.length === total;
	titulo(ctx, T, `${players.length}/${total}`, W - 64, T === TEMAS.limpo ? 104 : 118, 120, { align: "right", cor: cheio ? T.verde : T.texto });
	rotulo(ctx, T, cheio ? "Pronto para iniciar" : `faltam ${total - players.length}`, W - 66, T === TEMAS.limpo ? 140 : 158, { align: "right", size: 13 });
	const gap = 120;
	const cw = (W - 128 - gap) / 2;
	const top = y0 + 10;
	const disp = H - 64 - top - 70;
	for (const [i, team] of ["red", "blue"].entries()) {
		const x = 64 + i * (cw + gap);
		const dy = cabecaTime(ctx, T, x, top, cw, team, `${d[team].length}/${d.tamanho} · média ${media(d[team])}`);
		const h = Math.min(96, (disp - dy - (d.tamanho - 1) * 12) / d.tamanho);
		for (let s = 0; s < d.tamanho; s++) linhaJogador(ctx, T, imgs, d[team][s], x, top + dy + s * (h + 12), cw, h, corTime(T, team), s);
	}
	vs(ctx, T, W / 2, top + disp / 2 + 30);
	barraForca(ctx, T, W / 2 - 48, top + disp / 2 + 70, 96, d.forcaRed ?? 0, d.forcaBlue ?? 0);
	if (d.mapas?.length) rotulo(ctx, T, `Mapas: ${d.mapas.join(" · ")}`, 66, H - 52, { size: 13, maxW: W - 140 });
	return K.encode(canvas, d.formato);
}

async function entrada(nome, d) {
	const { canvas, ctx, T } = novo(nome);
	const p = d.p;
	const cor = corTime(T, d.team);
	const imgs = await K.preload([p.avatar, p.tierIcon, p.cardLarge, p.card]);
	const large = imgs.get(p.cardLarge);
	fundo(ctx, T, T === TEMAS.poster ? null : large, { escurecer: T === TEMAS.limpo ? "rgba(17,19,23,0.9)" : "rgba(15,25,35,0.86)" });
	const ax = 90;
	const ay = 80;
	const aw = 330;
	const ah = H - 160;
	caixa(ctx, T, ax, ay, aw, ah, { fill: T.painel2, borda: T === TEMAS.limpo ? null : cor, lw: T === TEMAS.poster ? 6 : 3 });
	imgNaCaixa(ctx, T, large, ax + 6, ay + 6, aw - 12, ah - 12);
	if (!large) titulo(ctx, T, NOME_TIME[d.team], ax + aw / 2, ay + ah / 2, 80, { align: "center", cor });
	avatar(ctx, T, imgs.get(p.avatar), ax + aw - 70, ay + ah - 70, 104, T === TEMAS.limpo ? "#fff" : cor);
	const x0 = ax + aw + 80;
	const larg = W - 80 - x0;
	let tx = x0;
	tx += tag(ctx, T, "Entrou na fila", tx, 104, { bg: cor, cor: "#fff", h: 36, size: 15 }) + 10;
	if (d.capitao) tag(ctx, T, "Capitão", tx, 104, { bg: MEDALHAS[0], cor: "#1b1405", h: 36, size: 15 });
	const tam = tamTitulo(ctx, T, p.nome, larg, 200, 70);
	titulo(ctx, T, p.nome, x0 - 4, 170 + tam * 0.72, tam, { maxW: larg });
	const yN = 170 + tam * 0.72;
	texto(ctx, p.riot ?? "", x0, yN + 44, { font: body(24, 600), color: T.fraco, maxW: larg });
	titulo(ctx, T, NOME_TIME[d.team], x0, yN + 130, 76, { cor });
	const tiles = [
		["Rank", p.tierNome, p.tierIcon],
		["Pontos", String(p.elo)],
		["Sua vaga", `${d.vaga}/${d.tamanho}`],
		["Na fila", `${d.naFila}/${d.total}`],
	];
	const gap = 16;
	const tw = (larg - gap * 3) / 4;
	const ty = Math.max(yN + 170, 560);
	tiles.forEach(([l, v, ic], i) => {
		const x = x0 + i * (tw + gap);
		caixa(ctx, T, x, ty, tw, 170);
		rotulo(ctx, T, l, x + 22, ty + 38, { size: 13 });
		const icon = ic ? imgs.get(ic) : null;
		if (icon) {
			ctx.drawImage(icon, x + 20, ty + 52, 64, 64);
			texto(ctx, v, x + 22, ty + 146, { font: body(18, 800), color: T.texto, maxW: tw - 40 });
		} else titulo(ctx, T, v, x + 20, ty + 136, 76, { cor: i === 2 ? cor : T.texto, maxW: tw - 36 });
	});
	rotulo(ctx, T, `${d.servidor} · mix #${d.proximoMix} · quando a fila encher, o capitão inicia`, x0, H - 56, { size: 13, maxW: larg });
	return K.encode(canvas, d.formato);
}

async function veto(nome, d) {
	const { canvas, ctx, T } = novo(nome);
	const imgs = await K.preload(d.mapas.map((m) => mapSplash(mapUuid(m.nome))));
	fundo(ctx, T);
	const escolhido = d.mapas.find((m) => m.status === "escolhido");
	const y0 = cabecalho(
		ctx,
		T,
		d.modo === "votacao" ? "Votação de mapa" : "Veto de mapas",
		escolhido ? `Mix #${d.numero} · mapa: ${escolhido.nome}` : `Mix #${d.numero}${d.vez ? ` · vez do ${NOME_TIME[d.vez]}` : ""}${d.capitaoVez ? ` (${d.capitaoVez})` : ""}`
	);
	if (d.vez && !escolhido) tag(ctx, T, `Vez do ${NOME_TIME[d.vez]}`, W - 64, 80, { align: "right", bg: corTime(T, d.vez), cor: "#fff", h: 40, size: 16 });
	const list = d.mapas;
	const cols = list.length <= 4 ? list.length : list.length <= 8 ? 4 : 5;
	const rows = Math.ceil(list.length / cols);
	const gap = 18;
	const cw = (W - 128 - gap * (cols - 1)) / cols;
	const disp = H - 60 - y0;
	const ch = Math.min(cw * 0.8, (disp - gap * (rows - 1)) / rows);
	list.forEach((m, i) => {
		const r = Math.floor(i / cols);
		const naLinha = Math.min(cols, list.length - r * cols);
		const x = 64 + ((cols - naLinha) * (cw + gap)) / 2 + (i % cols) * (cw + gap);
		const y = y0 + r * (ch + gap);
		const banido = m.status === "banido";
		const cor = m.status === "escolhido" ? MEDALHAS[0] : banido ? corTime(T, m.time) : null;
		caixa(ctx, T, x, y, cw, ch, { fill: T.painel2, borda: cor ?? undefined, lw: cor ? (T === TEMAS.poster ? 6 : 4) : undefined });
		imgNaCaixa(ctx, T, imgs.get(mapSplash(mapUuid(m.nome))), x + 4, y + 4, cw - 8, ch - 8, { alpha: banido ? 0.25 : 1 });
		const fh = 64;
		ctx.save();
		caminho(ctx, T, x + 4, y + 4, cw - 8, ch - 8);
		ctx.clip();
		ctx.fillStyle = T === TEMAS.poster ? T.texto : "rgba(10,14,19,0.86)";
		ctx.fillRect(x, y + ch - fh - 4, cw, fh + 4);
		ctx.restore();
		titulo(ctx, T, m.nome, x + 22, y + ch - 20, 46, { cor: banido ? "rgba(255,255,255,0.45)" : "#fff", maxW: cw - 150 });
		const st = banido ? [`Ban · ${NOME_TIME[m.time] ?? ""}`, cor, "#fff"] : m.status === "escolhido" ? ["Escolhido", MEDALHAS[0], "#1b1405"] : d.modo === "votacao" ? [`${m.votos ?? 0} voto(s)`, "#fff", "#111"] : ["Livre", T.verde, "#06210f"];
		tag(ctx, T, st[0], x + cw - 16, y + ch - fh + 12, { align: "right", bg: st[1], cor: st[2], h: 30, size: 12 });
		if (banido) {
			ctx.save();
			caminho(ctx, T, x + 4, y + 4, cw - 8, ch - 8);
			ctx.clip();
			ctx.strokeStyle = cor;
			ctx.lineWidth = 6;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x + cw, y + ch - fh);
			ctx.stroke();
			ctx.restore();
		}
	});
	return K.encode(canvas, d.formato);
}

function ladoAtual(d, team) {
	if (!d.ladoRed) return null;
	let l = team === "red" ? d.ladoRed : d.ladoRed === "ataque" ? "defesa" : "ataque";
	if (d.ladosTrocados) l = l === "ataque" ? "defesa" : "ataque";
	return l;
}

async function partida(nome, d) {
	const { canvas, ctx, T } = novo(nome);
	const players = [...d.red, ...d.blue];
	const imgs = await K.preload([...players.flatMap((p) => [p.avatar, p.tierIcon, p.card]), d.mapa ? mapSplash(mapUuid(d.mapa)) : null]);
	fundo(ctx, T, d.mapa ? imgs.get(mapSplash(mapUuid(d.mapa))) : null);
	const y0 = cabecalho(ctx, T, d.mapa ?? `Mix #${d.numero}`, `Mix #${d.numero} · ${d.status === "EM JOGO" ? "em jogo" : String(d.status).toLowerCase()}`);
	tag(ctx, T, d.status === "EM JOGO" ? "Em jogo" : d.status, W - 64, 80, { align: "right", bg: d.status === "EM JOGO" ? T.verde : T.texto, cor: d.status === "EM JOGO" ? "#06210f" : T.bg, h: 40, size: 16 });
	const gap = 120;
	const cw = (W - 128 - gap) / 2;
	const n = Math.max(d.red.length, d.blue.length, 1);
	const disp = H - 60 - y0;
	for (const [i, team] of ["red", "blue"].entries()) {
		const x = 64 + i * (cw + gap);
		const lado = ladoAtual(d, team);
		const dy = cabecaTime(ctx, T, x, y0, cw, team, lado ? (lado === "ataque" ? "Ataque" : "Defesa") : `média ${media(d[team])}`);
		const h = Math.min(96, (disp - dy - (n - 1) * 12) / n);
		d[team].forEach((p, s) => linhaJogador(ctx, T, imgs, p, x, y0 + dy + s * (h + 12), cw, h, corTime(T, team), s));
	}
	vs(ctx, T, W / 2, y0 + disp / 2 + 30);
	barraForca(ctx, T, W / 2 - 48, y0 + disp / 2 + 70, 96, d.forcaRed ?? 0, d.forcaBlue ?? 0);
	return K.encode(canvas, d.formato);
}

async function resultado(nome, d) {
	const { canvas, ctx, T } = novo(nome);
	const splash = mapSplash(mapUuid(d.mapa));
	const imgs = await K.preload([...[...d.red, ...d.blue].flatMap((p) => [p.avatar, p.agentIcon, p.card]), splash]);
	fundo(ctx, T, imgs.get(splash));
	const vR = d.vencedor === "red";
	const vB = d.vencedor === "blue";
	const py = 54;
	const ph = 130;
	if (T === TEMAS.poster) {
		ctx.fillStyle = vR ? T.red : T.painel2;
		ctx.fillRect(W / 2 - 560, py, 420, ph);
		ctx.fillStyle = T.texto;
		ctx.fillRect(W / 2 - 140, py, 280, ph);
		ctx.fillStyle = vB ? T.blue : T.painel2;
		ctx.fillRect(W / 2 + 140, py, 420, ph);
	} else {
		caixa(ctx, T, W / 2 - 560, py, 420, ph, { fill: vR ? `${T.red}33` : T.painel });
		caixa(ctx, T, W / 2 - 140, py, 280, ph, { fill: T.painel2 });
		caixa(ctx, T, W / 2 + 140, py, 420, ph, { fill: vB ? `${T.blue}33` : T.painel });
	}
	const corA = T === TEMAS.poster ? (vR ? "#fff" : T.texto) : vR ? T.red : T.fraco;
	const corB = T === TEMAS.poster ? (vB ? "#fff" : T.texto) : vB ? T.blue : T.fraco;
	titulo(ctx, T, "Time A", W / 2 - 530, py + 76, 48, { cor: corA });
	titulo(ctx, T, String(d.placar.red), W / 2 - 170, py + 112, 130, { cor: corA, align: "right" });
	titulo(ctx, T, d.mapa, W / 2, py + 70, 50, { cor: T === TEMAS.poster ? T.bg : T.texto, align: "center", maxW: 250 });
	rotulo(ctx, T, `Mix #${d.numero}${d.duracaoMin ? ` · ${d.duracaoMin} min` : ""}`, W / 2, py + 102, { align: "center", size: 12, cor: T === TEMAS.poster ? "rgba(236,232,225,0.7)" : T.fraco });
	titulo(ctx, T, String(d.placar.blue), W / 2 + 170, py + 112, 130, { cor: corB });
	titulo(ctx, T, "Time B", W / 2 + 530, py + 76, 48, { cor: corB, align: "right" });
	if (d.vencedor) tag(ctx, T, `Vitória do ${NOME_TIME[d.vencedor]}`, W / 2, py + ph + 14, { align: "center", bg: corTime(T, d.vencedor), cor: "#fff", h: 34, size: 14 });

	const gap = 32;
	const cw = (W - 128 - gap) / 2;
	const y = 254;
	for (const [i, team] of ["red", "blue"].entries()) {
		const x = 64 + i * (cw + gap);
		const COL = d.manual ? { pts: x + cw - 50 } : { k: x + cw - 330, d: x + cw - 272, a: x + cw - 214, acs: x + cw - 138, pts: x + cw - 50 };
		for (const [k, l] of [
			["k", "K"],
			["d", "D"],
			["a", "A"],
			["acs", "ACS"],
			["pts", "Pts"],
		])
			if (COL[k]) rotulo(ctx, T, l, COL[k], y + 18, { align: "center", size: 13 });
		const n = Math.max(1, d[team].length);
		const rh = Math.min(104, (H - 70 - y - 34 - (n - 1) * 10) / n);
		d[team].forEach((p, s) => {
			const ry = y + 34 + s * (rh + 10);
			linhaJogador(ctx, T, imgs, { ...p, avatar: p.agentIcon ?? p.avatar, tierIcon: null }, x, ry, cw, rh, corTime(T, team), null, { direita: COL.k ? 360 : 110 });
			const ty = ry + rh / 2 + 14;
			if (!d.manual) {
				titulo(ctx, T, String(p.k), COL.k, ty, 40, { align: "center" });
				titulo(ctx, T, String(p.d), COL.d, ty, 40, { align: "center", cor: T === TEMAS.poster ? T.red : "#FF8A93" });
				titulo(ctx, T, String(p.a), COL.a, ty, 40, { align: "center", cor: T.fraco });
				titulo(ctx, T, String(p.acs), COL.acs, ty, 40, { align: "center" });
			}
			const dl = p.delta ?? 0;
			titulo(ctx, T, `${dl > 0 ? "+" : ""}${dl}`, COL.pts, ty, 42, { align: "center", cor: dl > 0 ? T.verde : dl < 0 ? T.red : T.fraco });
		});
	}
	return K.encode(canvas, d.formato);
}

const valor = (r, metric) =>
	({ elo: `${r.elo}`, kd: Number(r.kd).toFixed(2), acs: `${r.acs}`, winrate: `${r.winrate}%`, hs: `${r.hs}%`, vitorias: `${r.vitorias}`, mvps: `${r.mvps}`, partidas: `${r.partidas}`, rank: r.riot?.rank?.tierNome ?? "-" })[metric] ?? `${r.elo}`;

async function ranking(nome, d) {
	const { canvas, ctx, T } = novo(nome);
	const { rows = [], metric = "elo", metricLabel = "ELO", cards = new Map(), banners = new Map() } = d;
	const top = rows.slice(0, 3);
	const resto = rows.slice(3, 10);
	const imgs = await K.preload([...rows.flatMap((r) => [r.avatar, r.riot?.rank?.icone]), ...top.map((r) => cards.get(r.userId)), ...resto.map((r) => banners.get(r.userId))]);
	fundo(ctx, T);
	const y0 = cabecalho(ctx, T, d.titulo ?? "Ranking", d.subtitulo);
	if (!rows.length) {
		titulo(ctx, T, "Ninguém jogou ainda nesta temporada", W / 2, 520, 60, { align: "center", cor: T.fraco });
		return K.encode(canvas, d.formato);
	}
	const px = 64;
	const pw = 820;
	const g = 18;
	const cw = (pw - g * 2) / 3;
	[1, 0, 2].forEach((idx, slot) => {
		const r = top[idx];
		const x = px + slot * (cw + g);
		const first = idx === 0;
		const y = first ? y0 : y0 + 40;
		const h = H - 56 - y;
		const medal = MEDALHAS[idx];
		if (!r) {
			caixa(ctx, T, x, y, cw, h, { fill: null, borda: T === TEMAS.poster ? "rgba(15,25,35,0.3)" : "rgba(255,255,255,0.12)" });
			titulo(ctx, T, `#${idx + 1}`, x + cw / 2, y + h / 2, 80, { align: "center", cor: T.fraco });
			return;
		}
		caixa(ctx, T, x, y, cw, h, { fill: T.painel2, borda: medal, lw: T === TEMAS.poster ? 5 : 3 });
		const art = imgs.get(cards.get(r.userId));
		const ah = h - 190;
		imgNaCaixa(ctx, T, art, x + 5, y + 5, cw - 10, ah, { corte: T.corte ? 12 : 0 });
		tag(ctx, T, `#${idx + 1}`, x + 16, y + 16, { bg: medal, cor: "#1b1405", h: 40, size: 20 });
		avatar(ctx, T, imgs.get(r.avatar), x + cw / 2 - 40, y + ah - 50, 80, medal);
		texto(ctx, cx(T, r.username ?? r.userId), x + cw / 2, y + ah + 62, { font: fonteTitulo(T, 38), color: T.texto, align: "center", maxW: cw - 24 });
		texto(ctx, r.riot ? `${r.riot.nome}${r.riot.tag ? `#${r.riot.tag}` : ""}` : "", x + cw / 2, y + ah + 88, { font: body(14, 600), color: T.fraco, align: "center", maxW: cw - 24 });
		titulo(ctx, T, valor(r, metric), x + cw / 2, y + h - 34, first ? 84 : 70, { align: "center", cor: first ? T.red : T.texto });
		rotulo(ctx, T, `${metricLabel} · ${r.winrate}% WR`, x + cw / 2, y + h - 14, { align: "center", size: 11 });
	});
	const lx = px + pw + 40;
	const lw = W - 64 - lx;
	const rh = Math.min(84, (H - 56 - y0 - 6 * 10) / 7);
	resto.forEach((r, i) => {
		const y = y0 + i * (rh + 10);
		const p = { nome: r.username ?? r.userId, riot: `${r.partidas} partidas · ${r.winrate}% WR`, avatar: r.avatar, card: banners.get(r.userId) };
		linhaJogador(ctx, T, imgs, p, lx, y, lw, rh, T === TEMAS.poster ? T.texto : "rgba(236,232,225,0.5)", i + 3, { direita: 150 });
		const ri = imgs.get(r.riot?.rank?.icone);
		if (ri) ctx.drawImage(ri, lx + lw - 150, y + rh / 2 - 18, 36, 36);
		titulo(ctx, T, valor(r, metric), lx + lw - 20, y + rh / 2 + 14, 42, { align: "right" });
	});
	return K.encode(canvas, d.formato);
}

const statList = (p) => [
	["Partidas", p.partidas, `${p.vitorias}V · ${p.derrotas}D`],
	["Winrate", `${p.winrate}%`, p.sequencia >= 2 ? `${p.sequencia} seguidas` : ""],
	["K/D", Number(p.kd).toFixed(2), `${p.kills}/${p.deaths}/${p.assists}`],
	["ACS", p.acs, `ADR ${p.adr}`],
	["HS%", `${p.hs}%`, ""],
	["MVPs", p.mvps, ""],
];

async function perfil(nome, d) {
	const { canvas, ctx, T } = novo(nome);
	const p = d.p;
	const card = d.card ?? (p.riot?.cardId ? { large: p.riot.card?.replace("smallart", "largeart"), wide: p.riot.cardWide } : null);
	const rankIcon = p.riot ? tierIcon(p.riot.rank.tier, "large") : null;
	const agentes = (d.agentes ?? []).slice(0, 4);
	const imgs = await K.preload([d.avatarUrl, card?.large, card?.wide, rankIcon, ...agentes.map((a) => a.icone)]);
	const large = imgs.get(card?.large);
	const wide = imgs.get(card?.wide) ?? large;
	const vitrine = d.estilo === "vitrine";
	fundo(ctx, T);

	let x0 = 64;
	if (vitrine) {
		caixa(ctx, T, 64, 64, 320, H - 128, { fill: T.painel2, borda: T === TEMAS.limpo ? null : T.red, lw: T === TEMAS.poster ? 6 : 3 });
		imgNaCaixa(ctx, T, large ?? wide, 70, 70, 308, H - 140);
		if (d.posicao) tag(ctx, T, `#${d.posicao} no ranking`, 80, H - 120, { bg: d.posicao <= 3 ? MEDALHAS[d.posicao - 1] : T.texto, cor: d.posicao <= 3 ? "#1b1405" : T.bg, h: 36, size: 14 });
		x0 = 430;
	} else if (wide) {
		ctx.save();
		caminho(ctx, T, 40, 40, W - 80, 300);
		ctx.clip();
		K.cover(ctx, wide, 40, 40, W - 80, 300);
		ctx.fillStyle = T === TEMAS.poster ? "rgba(236,232,225,0.35)" : "rgba(15,20,26,0.45)";
		ctx.fillRect(40, 40, W - 80, 300);
		ctx.restore();
		caixa(ctx, T, 40, 40, W - 80, 300, { fill: null });
	}
	const larg = W - 64 - x0;
	const topo = vitrine ? 90 : 230;
	avatar(ctx, T, imgs.get(d.avatarUrl), x0, topo, 150, T.red);
	const nx = x0 + 180;
	const nomeW = larg - 180 - 330;
	if (!vitrine && T === TEMAS.poster) {
		ctx.fillStyle = T.bg;
		ctx.fillRect(nx - 12, topo + 6, Math.min(nomeW + 24, 760), 150);
	}
	titulo(ctx, T, d.displayName, nx, topo + 86, tamTitulo(ctx, T, d.displayName, nomeW, 104, 50), { maxW: nomeW });
	texto(ctx, p.riot ? `${p.riot.nome}${p.riot.tag ? `#${p.riot.tag}` : ""} · nível ${p.riot.nivel}` : "Conta Riot não vinculada", nx + 2, topo + 120, { font: body(22, 600), color: T.fraco, maxW: nomeW });
	tag(ctx, T, `${!vitrine && d.posicao ? `#${d.posicao} · ` : ""}${d.temporada}`, nx, topo + 136, { bg: T.red, cor: "#fff", h: 30, size: 13 });
	const bx = W - 64 - 330;
	caixa(ctx, T, bx, topo - 10, 330, 210);
	const ri = imgs.get(rankIcon);
	if (ri) ctx.drawImage(ri, bx + 18, topo + 6, 96, 96);
	rotulo(ctx, T, "Rank Riot", bx + 130, topo + 34, { size: 12 });
	titulo(ctx, T, p.riot?.rank.tierNome ?? "—", bx + 128, topo + 82, 46, { maxW: 186 });
	ctx.fillStyle = T === TEMAS.poster ? T.linha : "rgba(255,255,255,0.1)";
	ctx.fillRect(bx + 18, topo + 120, 294, 2);
	rotulo(ctx, T, "Pontos no mix", bx + 20, topo + 160, { size: 12 });
	titulo(ctx, T, String(p.elo), bx + 312, topo + 182, 70, { align: "right", cor: T.red });
	const st = statList(p);
	const sy = vitrine ? 380 : 500;
	const g = 14;
	const tw = (larg - g * (st.length - 1)) / st.length;
	st.forEach(([l, v, sub], i) => {
		const x = x0 + i * (tw + g);
		caixa(ctx, T, x, sy, tw, 150);
		rotulo(ctx, T, l, x + tw / 2, sy + 34, { align: "center", size: 12 });
		titulo(ctx, T, String(v), x + tw / 2, sy + 100, 64, { align: "center", maxW: tw - 16 });
		if (sub) texto(ctx, sub, x + tw / 2, sy + 130, { font: body(13, 600), color: T.fraco, align: "center", maxW: tw - 16 });
	});
	const ay = sy + 190;
	rotulo(ctx, T, "Agentes mais jogados", x0, ay, { size: 13 });
	if (!agentes.length) texto(ctx, "Nenhuma partida nesta temporada ainda.", x0, ay + 50, { font: body(20, 500), color: T.fraco });
	const aw = (larg - 14 * 3) / 4;
	const ah = Math.min(130, H - 56 - ay - 20);
	agentes.forEach((a, i) => {
		const x = x0 + i * (aw + 14);
		const y = ay + 20;
		caixa(ctx, T, x, y, aw, ah);
		const ic = imgs.get(a.icone);
		const s = ah - 24;
		if (ic) imgNaCaixa(ctx, T, ic, x + 12, y + 12, s, s, { corte: T.corte ? 8 : 0 });
		titulo(ctx, T, a.nome, x + s + 26, y + ah / 2 + 6, 40, { maxW: aw - s - 40 });
		texto(ctx, `${a.partidas}p · ${a.winrate}% WR`, x + s + 28, y + ah / 2 + 32, { font: body(14, 600), color: T.fraco, maxW: aw - s - 40 });
	});
	return K.encode(canvas, d.formato);
}

const NOMES = Object.keys(TEMAS);
const mapa = (fn) => Object.fromEntries(NOMES.map((n) => [n, (d) => fn(n, d)]));

module.exports = {
	NOMES,
	TEMAS,
	fila: mapa(fila),
	entrada: mapa(entrada),
	veto: mapa(veto),
	partida: mapa(partida),
	resultado: mapa(resultado),
	ranking: mapa(ranking),
	perfil: mapa(perfil),
};
