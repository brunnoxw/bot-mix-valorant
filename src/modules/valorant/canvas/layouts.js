const { createCanvas } = require("@napi-rs/canvas");
const K = require("./kit");
const { mapSplash, mapUuid } = require("../services/assets");

const { W, H, C, TEAM, body, title, text, circleImage, crown } = K;
const MEDALHAS = ["#F5C451", "#C9D1D9", "#D08A4E"];
const CREME = "#ECE8E1";
const D_COR = "#FF8A93";
const media = (l) => (l.length ? Math.round(l.reduce((a, p) => a + (p.elo ?? 0), 0) / l.length) : 0);
const NOME_CURTO = { red: "TIME A", blue: "TIME B" };
const NOME_VIDRO = { red: "Time A", blue: "Time B" };
const valor = (r, metric) =>
	({ elo: `${r.elo}`, kd: Number(r.kd).toFixed(2), acs: `${r.acs}`, winrate: `${r.winrate}%`, hs: `${r.hs}%`, vitorias: `${r.vitorias}`, mvps: `${r.mvps}`, partidas: `${r.partidas}`, rank: r.riot?.rank?.tierNome ?? "-" })[metric] ?? `${r.elo}`;

function novo(estilo) {
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	K.usarEstilo(ctx, estilo);
	return { canvas, ctx };
}
function sombra(ctx, fn, blur = 12) {
	ctx.save();
	ctx.shadowColor = "rgba(0,0,0,0.85)";
	ctx.shadowBlur = blur;
	fn();
	ctx.restore();
}
function pintaNoCaminho(ctx, caminho, image, x, y, w, h, alpha = 1) {
	if (!image) return;
	ctx.save();
	caminho();
	ctx.clip();
	ctx.globalAlpha = alpha;
	K.cover(ctx, image, x, y, w, h);
	ctx.restore();
}
const italico = (ctx, x, y, str, opts) => K.italico(ctx, () => text(ctx, str, 0, 0, opts), x, y);

function tamanhoQueCabe(ctx, str, maxW, max, min = 18, spacing = 0, fonte = title) {
	ctx.letterSpacing = `${spacing}px`;
	let s = max;
	for (; s > min; s -= 2) {
		ctx.font = fonte(s, 700);
		if (ctx.measureText(str).width <= maxW) break;
	}
	ctx.letterSpacing = "0px";
	return s;
}

function fadeImg(ctx, image, x, y, w, h, { alpha = 1, de = 0.25, ate = 0.85, caminho } = {}) {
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
	if (caminho) {
		caminho();
		ctx.clip();
	}
	ctx.globalAlpha = alpha;
	ctx.drawImage(off, x, y, w, h);
	ctx.restore();
}

const SK = 22;

function placa(ctx, imgs, p, x, y, w, h, cor, idx) {
	if (!p) {
		ctx.save();
		ctx.setLineDash([10, 8]);
		K.skewRect(ctx, x, y, w, h, SK);
		ctx.strokeStyle = "rgba(255,255,255,0.16)";
		ctx.lineWidth = 2;
		ctx.stroke();
		ctx.restore();
		italico(ctx, x + 60, y + h / 2 + 12, "VAGA ABERTA", { font: title(36, 700), color: "rgba(255,255,255,0.2)", spacing: 3 });
		return;
	}
	K.fillSkew(ctx, x, y, w, h, "#12151C", SK);
	fadeImg(ctx, imgs.get(p.card), x, y, w * 0.75, h, { alpha: 0.75, de: 0.2, ate: 0.95, caminho: () => K.skewRect(ctx, x, y, w, h, SK) });
	K.fillSkew(ctx, x, y, 34, h, cor, SK);
	italico(ctx, x + 22, y + h / 2 + 10, String(idx + 1), { font: title(30, 700), color: "#fff" });
	circleImage(ctx, imgs.get(p.avatar), x + 82, y + h / 2, h / 2 - 16, p.capitao ? C.gold : "rgba(255,255,255,0.85)", 3);
	if (p.capitao) {
		K.fillSkew(ctx, x + 64, y + 4, 38, 20, C.gold, 6);
		crown(ctx, x + 75, y + 6, 16, "#1b1405");
	}
	const nx = x + 82 + h / 2;
	const boxW = 214;
	sombra(ctx, () => {
		italico(ctx, nx, y + h / 2 + 4, String(p.nome).toUpperCase(), { font: title(44, 700), color: "#fff", maxW: w - (nx - x) - boxW - 30, spacing: 1 });
		text(ctx, p.riot ?? "", nx + 4, y + h / 2 + 28, { font: body(14, 700), color: "rgba(255,255,255,0.6)", maxW: w - (nx - x) - boxW - 30 });
	});
	const bx = x + w - boxW;
	K.fillSkew(ctx, bx, y, boxW, h, "#0B0D12", SK);
	const ri = imgs.get(p.tierIcon);
	if (ri) ctx.drawImage(ri, bx + 26, y + h / 2 - 24, 48, 48);
	italico(ctx, bx + boxW - 30, y + h / 2 + 8, String(p.elo), { font: title(48, 700), color: "#fff", align: "right" });
	text(ctx, "PTS", bx + boxW - 32, y + h / 2 + 28, { font: body(11, 800), color: C.muted, align: "right", spacing: 2 });
}

function blocoTime(ctx, x, y, w, h, team, info, { cheio = true } = {}) {
	const cor = TEAM[team].cor;
	K.fillSkew(ctx, x, y, w, h, cheio ? cor : `${cor}55`, SK);
	italico(ctx, x + 36, y + h - 18, NOME_CURTO[team], { font: title(58, 700), color: "#fff", spacing: 3 });
	if (info) italico(ctx, x + w - 36, y + h - 22, info, { font: body(17, 800), color: "rgba(255,255,255,0.92)", align: "right", spacing: 1 });
}

function chipSkew(ctx, str, x, y, { bg = "#12151C", color = "#fff", h = 34, font = body(15, 800), align = "left" } = {}) {
	ctx.font = font;
	ctx.letterSpacing = "2px";
	const w = ctx.measureText(str).width + 44;
	ctx.letterSpacing = "0px";
	const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
	K.fillSkew(ctx, left, y, w, h, bg, 10);
	text(ctx, str, left + w / 2, y + h / 2 + 1, { font, color, align: "center", baseline: "middle", spacing: 2 });
	return w;
}

function barraForca(ctx, x, y, w, fr, fb) {
	const total = fr + fb;
	const pr = total ? fr / total : 0.5;
	K.fillSkew(ctx, x, y, w * pr, 10, C.red, 4);
	K.fillSkew(ctx, x + w * pr, y, w * (1 - pr), 10, C.blue, 4);
}

function chip(ctx, str, x, y, { cor = "#fff", bg = "rgba(255,255,255,0.1)", h = 36, font = body(16, 700), align = "left", ponto } = {}) {
	ctx.font = font;
	const pw = ponto ? 18 : 0;
	const w = ctx.measureText(str).width + 32 + pw;
	const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
	ctx.beginPath();
	ctx.roundRect(left, y, w, h, h / 2);
	ctx.fillStyle = bg;
	ctx.fill();
	ctx.strokeStyle = "rgba(255,255,255,0.14)";
	ctx.lineWidth = 1;
	ctx.stroke();
	if (ponto) {
		ctx.beginPath();
		ctx.arc(left + 20, y + h / 2, 5, 0, Math.PI * 2);
		ctx.fillStyle = ponto;
		ctx.fill();
	}
	text(ctx, str, left + 16 + pw + (w - 32 - pw) / 2, y + h / 2 + 1, { font, color: cor, align: "center", baseline: "middle" });
	return w;
}

function linhaVidro(ctx, imgs, p, x, y, w, h, cor, { direita } = {}) {
	if (!p) {
		ctx.save();
		ctx.setLineDash([8, 7]);
		ctx.beginPath();
		ctx.roundRect(x, y, w, h, 22);
		ctx.strokeStyle = "rgba(255,255,255,0.14)";
		ctx.lineWidth = 1.5;
		ctx.stroke();
		ctx.restore();
		text(ctx, "Vaga livre", x + w / 2, y + h / 2 + 7, { font: body(20, 600), color: "rgba(255,255,255,0.3)", align: "center" });
		return;
	}
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, 22);
	ctx.fillStyle = "rgba(255,255,255,0.05)";
	ctx.fill();
	fadeImg(ctx, imgs.get(p.card), x, y, w * 0.8, h, {
		alpha: 0.5,
		de: 0.15,
		ate: 0.95,
		caminho: () => {
			ctx.beginPath();
			ctx.roundRect(x, y, w, h, 22);
		},
	});
	ctx.beginPath();
	ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 22);
	ctx.strokeStyle = "rgba(255,255,255,0.1)";
	ctx.lineWidth = 1;
	ctx.stroke();
	const r = h / 2 - 14;
	circleImage(ctx, imgs.get(p.avatar), x + 22 + r, y + h / 2, r, cor, 3);
	if (p.capitao) chip(ctx, "Capitão", x + 22 + r * 2 - 10, y + 6, { h: 22, font: body(11, 800), bg: C.gold, cor: "#1b1405" });
	const nx = x + 40 + r * 2;
	const dirW = direita ?? 230;
	text(ctx, p.nome, nx, y + h / 2 - 2, { font: body(24, 800), color: "#fff", maxW: w - (nx - x) - dirW });
	text(ctx, p.riot ?? "", nx, y + h / 2 + 24, { font: body(15, 500), color: "rgba(255,255,255,0.55)", maxW: w - (nx - x) - dirW });
	if (direita == null) {
		const ri = imgs.get(p.tierIcon);
		if (ri) ctx.drawImage(ri, x + w - 200, y + h / 2 - 22, 44, 44);
		chip(ctx, `${p.elo} pts`, x + w - 18, y + h / 2 - 18, { align: "right", font: body(17, 800), bg: "rgba(255,255,255,0.12)" });
	}
}

function anel(ctx, cx, cy, r, frac, cor, centro, rotulo) {
	ctx.save();
	ctx.lineCap = "round";
	ctx.lineWidth = 12;
	ctx.strokeStyle = "rgba(255,255,255,0.12)";
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.stroke();
	ctx.strokeStyle = cor;
	ctx.shadowColor = cor;
	ctx.shadowBlur = 16;
	ctx.beginPath();
	ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, Math.min(1, frac)));
	ctx.stroke();
	ctx.restore();
	text(ctx, centro, cx, cy + 10, { font: body(34, 800), color: "#fff", align: "center" });
	if (rotulo) text(ctx, rotulo, cx, cy + 36, { font: body(13, 600), color: "rgba(255,255,255,0.6)", align: "center" });
}

function cabecalhoVidro(ctx, titulo, sub, x = 64, y = 104) {
	text(ctx, titulo, x, y, { font: body(64, 800), color: "#fff", spacing: -1 });
	if (sub) text(ctx, sub, x + 2, y + 38, { font: body(21, 500), color: "rgba(255,255,255,0.6)", maxW: 1000 });
}

async function filaEsports(d) {
	const { canvas, ctx } = novo("esports");
	const players = [...d.red, ...d.blue];
	const imgs = await K.preload(players.flatMap((p) => [p.avatar, p.tierIcon, p.card]));
	K.background(ctx, { left: C.red, right: C.blue });
	const n = players.length;
	const total = d.tamanho * 2;
	blocoTime(ctx, 40, 40, 560, 96, "red", `${d.red.length}/${d.tamanho} · MÉD ${media(d.red)}`);
	blocoTime(ctx, W - 600, 40, 560, 96, "blue", `${d.blue.length}/${d.tamanho} · MÉD ${media(d.blue)}`);
	K.fillSkew(ctx, W / 2 - 190, 40, 380, 96, "#0B0D12", SK);
	italico(ctx, W / 2, 112, `${n}/${total}`, { font: title(92, 700), color: n === total ? C.green : "#fff", align: "center" });
	chipSkew(ctx, `FILA DO MIX · ${d.servidor} · ${d.tamanho}V${d.tamanho} · ${d.temporada} · MIX #${d.proximoMix}`.toUpperCase(), W / 2, 152, { align: "center", bg: "#0B0D12", color: "rgba(255,255,255,0.75)", font: body(13, 800), h: 30 });
	const colW = 640;
	const h = Math.min(104, (650 - (d.tamanho - 1) * 22) / d.tamanho);
	for (const [i, team] of ["red", "blue"].entries()) {
		const x = i === 0 ? 40 : W - 40 - colW;
		for (let s = 0; s < d.tamanho; s++) placa(ctx, imgs, d[team][s], x, 214 + s * (h + 22), colW, h, TEAM[team].cor, s);
	}
	italico(ctx, W / 2, 560, "VS", { font: title(150, 700), color: "#fff", align: "center" });
	barraForca(ctx, W / 2 - 90, 590, 180, d.forcaRed ?? 0, d.forcaBlue ?? 0);
	text(ctx, `Δ FORÇA ${Math.abs((d.forcaRed ?? 0) - (d.forcaBlue ?? 0))}`, W / 2, 630, { font: body(14, 800), color: C.muted, align: "center", spacing: 2 });
	return K.encode(canvas, d.formato);
}

async function filaVidro(d) {
	const { canvas, ctx } = novo("vidro");
	const players = [...d.red, ...d.blue];
	const imgs = await K.preload(players.flatMap((p) => [p.avatar, p.tierIcon, p.card]));
	K.background(ctx, { left: C.red, right: C.blue });
	const total = d.tamanho * 2;
	cabecalhoVidro(ctx, "Fila do mix", `${d.servidor} · ${d.tamanho}v${d.tamanho} · ${d.temporada} · próximo: mix #${d.proximoMix}`);
	anel(ctx, W - 130, 100, 62, players.length / total, players.length === total ? C.green : "#fff", `${players.length}/${total}`, "jogadores");
	const gap = 32;
	const cw = (W - 128 - gap) / 2;
	for (const [i, team] of ["red", "blue"].entries()) {
		const x = 64 + i * (cw + gap);
		const y = 196;
		K.glass(ctx, x, y, cw, 660, 34);
		chip(ctx, NOME_VIDRO[team], x + 24, y + 22, { font: body(20, 800), ponto: TEAM[team].cor, h: 40 });
		chip(ctx, `${d[team].length}/${d.tamanho} · média ${media(d[team])}`, x + cw - 24, y + 24, { align: "right", font: body(15, 600), cor: "rgba(255,255,255,0.75)", h: 36 });
		const rowH = Math.min(104, (660 - 100 - (d.tamanho - 1) * 12) / d.tamanho);
		for (let s = 0; s < d.tamanho; s++) linhaVidro(ctx, imgs, d[team][s], x + 20, y + 84 + s * (rowH + 12), cw - 40, rowH, TEAM[team].cor);
	}
	return K.encode(canvas, d.formato);
}

async function entradaEsports(d) {
	const { canvas, ctx } = novo("esports");
	const p = d.p;
	const cor = TEAM[d.team].cor;
	const imgs = await K.preload([p.avatar, p.tierIcon, p.cardLarge, p.card]);
	const large = imgs.get(p.cardLarge);
	ctx.fillStyle = "#0A0C10";
	ctx.fillRect(0, 0, W, H);
	if (large) {
		K.blurCover(ctx, large, 0, 0, W, H);
		ctx.fillStyle = "rgba(10,12,16,0.72)";
		ctx.fillRect(0, 0, W, H);
	}
	const g = ctx.createLinearGradient(0, 0, W * 0.6, 0);
	g.addColorStop(0, `${cor}CC`);
	g.addColorStop(1, `${cor}00`);
	ctx.fillStyle = g;
	K.skewRect(ctx, -200, 0, W * 0.62, H, 260);
	ctx.fill();
	const cx = 110;
	const cy = 70;
	const cw = 400;
	const ch = 760;
	K.fillSkew(ctx, cx, cy, cw, ch, "#12151C", 70);
	pintaNoCaminho(ctx, () => K.skewRect(ctx, cx, cy, cw, ch, 70), large, cx, cy, cw, ch);
	K.skewRect(ctx, cx, cy, cw, ch, 70);
	ctx.strokeStyle = "#fff";
	ctx.lineWidth = 3;
	ctx.stroke();
	const x0 = 590;
	chipSkew(ctx, "NOVO NA FILA", x0, 150, { bg: cor, font: body(16, 800), h: 38 });
	if (d.capitao) chipSkew(ctx, "CAPITÃO", x0 + 210, 150, { bg: C.gold, color: "#1b1405", font: body(16, 800), h: 38 });
	const tamNome = tamanhoQueCabe(ctx, String(p.nome).toUpperCase(), W - x0 - 80, 190, 80, 2);
	sombra(ctx, () => italico(ctx, x0, 340, String(p.nome).toUpperCase(), { font: title(tamNome, 700), color: "#fff", maxW: W - x0 - 60, spacing: 2 }), 20);
	text(ctx, p.riot ?? "", x0 + 8, 390, { font: body(26, 700), color: "rgba(255,255,255,0.7)" });
	italico(ctx, x0 + 6, 480, TEAM[d.team].nome, { font: title(76, 700), color: cor, spacing: 3 });
	const stats = [
		["RANK", p.tierNome, p.tierIcon],
		["PONTOS", String(p.elo)],
		["VAGA", `${d.vaga}/${d.tamanho}`],
		["FILA", `${d.naFila}/${d.total}`],
	];
	const sw = 228;
	stats.forEach(([l, v, ic], i) => {
		const x = x0 + i * (sw + 8);
		K.fillSkew(ctx, x, 560, sw, 170, i % 2 ? "#12151C" : "#171B24", SK);
		text(ctx, l, x + 44, 600, { font: body(14, 800), color: C.muted, spacing: 3 });
		const icon = ic ? imgs.get(ic) : null;
		if (icon) {
			ctx.drawImage(icon, x + 34, 612, 64, 64);
			text(ctx, v, x + 38, 708, { font: body(17, 800), color: "#fff", maxW: sw - 60 });
		} else italico(ctx, x + 40, 690, v, { font: title(76, 700), color: i === 2 ? cor : "#fff", maxW: sw - 60 });
	});
	text(ctx, `${d.servidor} · MIX #${d.proximoMix} · QUANDO A FILA ENCHER, O CAPITÃO INICIA`.toUpperCase(), x0 + 6, 790, { font: body(14, 800), color: "rgba(255,255,255,0.45)", spacing: 3, maxW: W - x0 - 60 });
	K.frame(ctx);
	return K.encode(canvas, d.formato);
}

async function entradaVidro(d) {
	const { canvas, ctx } = novo("vidro");
	const p = d.p;
	const cor = TEAM[d.team].cor;
	const imgs = await K.preload([p.avatar, p.tierIcon, p.cardLarge]);
	const large = imgs.get(p.cardLarge);
	if (large) {
		ctx.fillStyle = "#0B0F1A";
		ctx.fillRect(0, 0, W, H);
		K.blurCover(ctx, large, 0, 0, W, H, { scale: 0.03 });
		ctx.fillStyle = "rgba(11,15,26,0.45)";
		ctx.fillRect(0, 0, W, H);
		K.frame(ctx);
	} else K.background(ctx, { left: cor, right: null });
	const gx = 170;
	const gy = 110;
	const gw = W - 340;
	const gh = 680;
	K.glass(ctx, gx, gy, gw, gh, 44, { tint: "rgba(255,255,255,0.09)" });
	const ax = gx + 40;
	const ay = gy + 40;
	const aw = 290;
	const ah = gh - 80;
	ctx.save();
	ctx.beginPath();
	ctx.roundRect(ax, ay, aw, ah, 28);
	ctx.clip();
	if (large) K.cover(ctx, large, ax, ay, aw, ah);
	else {
		ctx.fillStyle = `${cor}33`;
		ctx.fillRect(ax, ay, aw, ah);
	}
	ctx.restore();
	circleImage(ctx, imgs.get(p.avatar), ax + aw - 10, ay + ah - 70, 52, "#fff", 4);
	const x0 = ax + aw + 70;
	chip(ctx, "Você entrou na fila", x0, gy + 56, { ponto: cor, font: body(17, 700), h: 40 });
	if (d.capitao) chip(ctx, "Capitão do time", x0 + 245, gy + 56, { bg: C.gold, cor: "#1b1405", font: body(16, 800), h: 40 });
	text(ctx, p.nome, x0, gy + 190, { font: body(tamanhoQueCabe(ctx, p.nome, gx + gw - x0 - 50, 82, 40, -2, body), 800), color: "#fff", maxW: gx + gw - x0 - 40, spacing: -2 });
	text(ctx, p.riot ?? "", x0 + 2, gy + 232, { font: body(24, 500), color: "rgba(255,255,255,0.6)" });
	const ri = imgs.get(p.tierIcon);
	if (ri) ctx.drawImage(ri, x0, gy + 256, 52, 52);
	text(ctx, `${p.tierNome} · ${p.elo} pts`, x0 + 64, gy + 292, { font: body(22, 700), color: "rgba(255,255,255,0.85)" });
	text(ctx, NOME_VIDRO[d.team], x0, gy + 380, { font: body(48, 800), color: cor, spacing: -1 });
	const tiles = [
		["Sua vaga", `${d.vaga}/${d.tamanho}`],
		["Na fila", `${d.naFila}/${d.total}`],
		["Próximo mix", `#${d.proximoMix}`],
	];
	const tw = (gx + gw - 40 - x0 - 2 * 18) / 3;
	tiles.forEach(([l, v], i) => {
		const tx = x0 + i * (tw + 18);
		K.glass(ctx, tx, gy + 430, tw, 170, 26, { shadow: false, tint: "rgba(255,255,255,0.06)" });
		text(ctx, l, tx + 26, gy + 474, { font: body(16, 600), color: "rgba(255,255,255,0.6)" });
		text(ctx, v, tx + 24, gy + 560, { font: body(58, 800), color: i === 0 ? cor : "#fff", spacing: -1 });
	});
	return K.encode(canvas, d.formato);
}

async function vetoEsports(d) {
	const { canvas, ctx } = novo("esports");
	const imgs = await K.preload(d.mapas.map((m) => mapSplash(mapUuid(m.nome))));
	const vezCor = d.vez ? TEAM[d.vez].cor : C.gold;
	K.background(ctx, { left: d.vez === "red" ? C.red : null, right: d.vez === "blue" ? C.blue : null, accent: vezCor });
	const escolhido = d.mapas.find((m) => m.status === "escolhido");
	K.header(ctx, d.modo === "votacao" ? "VOTAÇÃO DE MAPA" : "MAP VETO", escolhido ? `Mix #${d.numero} · mapa: ${escolhido.nome}` : `Mix #${d.numero} · vez do ${TEAM[d.vez]?.nome ?? "-"}${d.capitaoVez ? ` · ${d.capitaoVez}` : ""}`, vezCor, { y: 110 });
	const n = d.mapas.length;
	const sk = 70;
	const gap = 12;
	const sw = (W - 80 - sk - gap * (n - 1)) / n + sk / n;
	const y = 190;
	const h = 660;
	d.mapas.forEach((m, i) => {
		const x = 40 + i * (sw - sk / n + gap);
		const im = imgs.get(mapSplash(mapUuid(m.nome)));
		const caminho = () => K.skewRect(ctx, x, y, sw, h, sk);
		K.fillSkew(ctx, x, y, sw, h, "#12151C", sk);
		pintaNoCaminho(ctx, caminho, im, x, y, sw, h, m.status === "banido" ? 0.28 : 1);
		ctx.save();
		caminho();
		ctx.clip();
		const g = ctx.createLinearGradient(0, y + h * 0.45, 0, y + h);
		g.addColorStop(0, "rgba(10,12,16,0)");
		g.addColorStop(1, "rgba(10,12,16,0.95)");
		ctx.fillStyle = g;
		ctx.fillRect(x, y, sw, h);
		ctx.restore();
		const cor = m.status === "escolhido" ? C.gold : m.status === "banido" ? (TEAM[m.time]?.cor ?? C.muted) : null;
		if (cor) {
			caminho();
			ctx.strokeStyle = cor;
			ctx.lineWidth = 4;
			ctx.stroke();
		}
		const baseW = sw - sk - 24;
		const tam = tamanhoQueCabe(ctx, m.nome.toUpperCase(), baseW, 56, 22, 2);
		sombra(ctx, () => italico(ctx, x + 16, y + h - 30, m.nome.toUpperCase(), { font: title(tam, 700), color: m.status === "banido" ? "rgba(255,255,255,0.4)" : "#fff", spacing: 2 }));
		const topoC = x + sk + (sw - sk) / 2 - 12;
		if (m.status === "banido") {
			chipSkew(ctx, "BAN", topoC, y + 26, { align: "center", bg: cor, font: body(15, 800), h: 32 });
			text(ctx, NOME_CURTO[m.time] ?? "", topoC, y + 80, { font: body(12, 800), color: cor, align: "center", spacing: 2, maxW: sw - sk - 20 });
		}
		if (m.status === "escolhido") chipSkew(ctx, "PICK", topoC, y + 26, { align: "center", bg: C.gold, color: "#1b1405", font: body(15, 800), h: 32 });
		if (d.modo === "votacao" && m.status !== "banido") {
			italico(ctx, topoC + 10, y + 150, String(m.votos ?? 0), { font: title(90, 700), color: C.gold, align: "center" });
			text(ctx, "VOTOS", topoC, y + 178, { font: body(12, 800), color: C.gold, align: "center", spacing: 3 });
		}
	});
	return K.encode(canvas, d.formato);
}

async function vetoVidro(d) {
	const { canvas, ctx } = novo("vidro");
	const imgs = await K.preload(d.mapas.map((m) => mapSplash(mapUuid(m.nome))));
	K.background(ctx, { left: d.vez === "red" ? C.red : "#7C5CFF", right: d.vez === "blue" ? C.blue : "#22D3EE" });
	const escolhido = d.mapas.find((m) => m.status === "escolhido");
	cabecalhoVidro(ctx, d.modo === "votacao" ? "Votação de mapa" : "Veto de mapas", escolhido ? `Mix #${d.numero} · mapa definido: ${escolhido.nome}` : `Mix #${d.numero}${d.vez ? ` · vez do ${NOME_VIDRO[d.vez]}` : ""}${d.capitaoVez ? ` (${d.capitaoVez})` : ""}`);
	const list = d.mapas;
	const cols = list.length <= 4 ? list.length : list.length <= 8 ? 4 : 5;
	const rows = Math.ceil(list.length / cols);
	const gap = 22;
	const cw = (W - 128 - gap * (cols - 1)) / cols;
	const ch = Math.min(cw * 0.9, (680 - gap * (rows - 1)) / rows);
	list.forEach((m, i) => {
		const r = Math.floor(i / cols);
		const naLinha = Math.min(cols, list.length - r * cols);
		const x = 64 + ((cols - naLinha) * (cw + gap)) / 2 + (i % cols) * (cw + gap);
		const y = 180 + r * (ch + gap);
		const im = imgs.get(mapSplash(mapUuid(m.nome)));
		ctx.save();
		ctx.shadowColor = m.status === "escolhido" ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.4)";
		ctx.shadowBlur = m.status === "escolhido" ? 30 : 24;
		ctx.beginPath();
		ctx.roundRect(x, y, cw, ch, 28);
		ctx.fillStyle = "#151a28";
		ctx.fill();
		ctx.restore();
		pintaNoCaminho(ctx, () => {
			ctx.beginPath();
			ctx.roundRect(x, y, cw, ch, 28);
		}, im, x, y, cw, ch, m.status === "banido" ? 0.3 : 1);
		K.glass(ctx, x + 12, y + ch - 76, cw - 24, 64, 20, { shadow: false, tint: "rgba(15,19,32,0.55)" });
		text(ctx, m.nome, x + 32, y + ch - 34, { font: body(28, 800), color: m.status === "banido" ? "rgba(255,255,255,0.4)" : "#fff" });
		const st =
			m.status === "banido"
				? [`Banido · ${m.time === "red" ? "Time A" : "Time B"}`, TEAM[m.time]?.cor ?? "#888"]
				: m.status === "escolhido"
					? ["Escolhido", C.gold]
					: d.modo === "votacao"
						? [`${m.votos ?? 0} voto(s)`, "#fff"]
						: ["Disponível", C.green];
		chip(ctx, st[0], x + cw - 26, y + ch - 62, { align: "right", ponto: st[1], font: body(14, 700), h: 34 });
		if (m.status === "escolhido") {
			ctx.beginPath();
			ctx.roundRect(x - 1, y - 1, cw + 2, ch + 2, 29);
			ctx.strokeStyle = "rgba(255,255,255,0.9)";
			ctx.lineWidth = 3;
			ctx.stroke();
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

async function partidaEsports(d) {
	const { canvas, ctx } = novo("esports");
	const players = [...d.red, ...d.blue];
	const imgs = await K.preload(players.flatMap((p) => [p.avatar, p.tierIcon, p.card]));
	if (d.mapa) await K.mapBackground(ctx, mapSplash(mapUuid(d.mapa)), { darken: 0.74 });
	else K.background(ctx, { left: C.red, right: C.blue });
	K.fillSkew(ctx, W / 2 - 250, 34, 500, 110, "#0B0D12", SK);
	const tit = d.mapa ? d.mapa.toUpperCase() : `MIX #${d.numero}`;
	italico(ctx, W / 2, 118, tit, { font: title(tamanhoQueCabe(ctx, tit, 430, 100, 50, 4), 700), color: "#fff", align: "center", spacing: 4, maxW: 440 });
	chipSkew(ctx, `${d.status} · MIX #${d.numero}`, W / 2, 158, { align: "center", bg: d.status === "EM JOGO" ? C.green : "#12151C", color: d.status === "EM JOGO" ? "#06210f" : "#fff", font: body(14, 800), h: 32 });
	const colW = 640;
	const n = Math.max(d.red.length, d.blue.length, 1);
	const h = Math.min(100, (660 - (n - 1) * 16) / n);
	for (const [i, team] of ["red", "blue"].entries()) {
		const x = i === 0 ? 40 : W - 40 - colW;
		const lado = ladoAtual(d, team);
		blocoTime(ctx, i === 0 ? 40 : W - 40 - 470, 46, 470, 84, team, lado ? lado.toUpperCase() : `MÉD ${media(d[team])}`);
		d[team].forEach((p, s) => placa(ctx, imgs, p, x, 226 + s * (h + 16), colW, h, TEAM[team].cor, s));
	}
	italico(ctx, W / 2, 560, "VS", { font: title(140, 700), color: "#fff", align: "center" });
	barraForca(ctx, W / 2 - 80, 590, 160, d.forcaRed ?? 0, d.forcaBlue ?? 0);
	return K.encode(canvas, d.formato);
}

async function partidaVidro(d) {
	const { canvas, ctx } = novo("vidro");
	const players = [...d.red, ...d.blue];
	const imgs = await K.preload(players.flatMap((p) => [p.avatar, p.tierIcon, p.card]));
	if (d.mapa) await K.mapBackground(ctx, mapSplash(mapUuid(d.mapa)));
	else K.background(ctx, { left: C.red, right: C.blue });
	K.glass(ctx, W / 2 - 330, 44, 660, 120, 60);
	text(ctx, d.mapa ?? `Mix #${d.numero}`, W / 2, 112, { font: body(52, 800), color: "#fff", align: "center", spacing: -1 });
	text(ctx, `${d.status === "EM JOGO" ? "Em jogo" : d.status.charAt(0) + d.status.slice(1).toLowerCase()} · mix #${d.numero}`, W / 2, 146, { font: body(18, 600), color: "rgba(255,255,255,0.65)", align: "center" });
	const gap = 150;
	const cw = (W - 128 - gap) / 2;
	const n = Math.max(d.red.length, d.blue.length, 1);
	const rowH = Math.min(100, (620 - 90 - (n - 1) * 12) / n);
	for (const [i, team] of ["red", "blue"].entries()) {
		const x = 64 + i * (cw + gap);
		K.glass(ctx, x, 200, cw, 650, 34);
		chip(ctx, NOME_VIDRO[team], x + 24, 222, { ponto: TEAM[team].cor, font: body(19, 800), h: 40 });
		const lado = ladoAtual(d, team);
		chip(ctx, lado ? (lado === "ataque" ? "Ataque" : "Defesa") : `média ${media(d[team])}`, x + cw - 24, 224, { align: "right", font: body(15, 600), h: 36 });
		d[team].forEach((p, s) => linhaVidro(ctx, imgs, p, x + 20, 284 + s * (rowH + 12), cw - 40, rowH, TEAM[team].cor, { direita: 140 }));
		d[team].forEach((p, s) => {
			const y = 284 + s * (rowH + 12);
			chip(ctx, `${p.elo}`, x + cw - 40, y + rowH / 2 - 18, { align: "right", font: body(17, 800), bg: "rgba(255,255,255,0.12)" });
		});
	}
	ctx.save();
	ctx.beginPath();
	ctx.arc(W / 2, 520, 62, 0, Math.PI * 2);
	ctx.fillStyle = "rgba(255,255,255,0.1)";
	ctx.fill();
	ctx.strokeStyle = "rgba(255,255,255,0.25)";
	ctx.lineWidth = 1.5;
	ctx.stroke();
	ctx.restore();
	text(ctx, "VS", W / 2, 534, { font: body(40, 800), color: "#fff", align: "center" });
	text(ctx, `Δ ${Math.abs((d.forcaRed ?? 0) - (d.forcaBlue ?? 0))}`, W / 2, 616, { font: body(18, 700), color: "rgba(255,255,255,0.6)", align: "center" });
	return K.encode(canvas, d.formato);
}

async function resultadoEsports(d) {
	const { canvas, ctx } = novo("esports");
	const imgs = await K.preload([...d.red, ...d.blue].flatMap((p) => [p.avatar, p.agentIcon, p.card]));
	await K.mapBackground(ctx, mapSplash(mapUuid(d.mapa)), { darken: 0.8 });
	const vRed = d.vencedor === "red";
	const vBlue = d.vencedor === "blue";
	K.fillSkew(ctx, W / 2 - 560, 36, 440, 108, vRed ? C.red : `${C.red}55`, SK);
	italico(ctx, W / 2 - 520, 112, "TIME A", { font: title(54, 700), color: "#fff", spacing: 3 });
	italico(ctx, W / 2 - 150, 128, String(d.placar.red), { font: title(120, 700), color: "#fff", align: "right" });
	K.fillSkew(ctx, W / 2 - 120, 36, 240, 108, "#0B0D12", SK);
	italico(ctx, W / 2, 88, d.mapa.toUpperCase(), { font: title(46, 700), color: "#fff", align: "center", spacing: 3 });
	text(ctx, `MIX #${d.numero}${d.duracaoMin ? ` · ${d.duracaoMin} MIN` : ""}`, W / 2, 120, { font: body(13, 800), color: C.muted, align: "center", spacing: 2 });
	K.fillSkew(ctx, W / 2 + 120, 36, 440, 108, vBlue ? C.blue : `${C.blue}55`, SK);
	italico(ctx, W / 2 + 150, 128, String(d.placar.blue), { font: title(120, 700), color: "#fff" });
	italico(ctx, W / 2 + 520, 112, "TIME B", { font: title(54, 700), color: "#fff", align: "right", spacing: 3 });
	if (d.vencedor) chipSkew(ctx, `VITÓRIA ${TEAM[d.vencedor].nome}`, W / 2, 158, { align: "center", bg: TEAM[d.vencedor].cor, font: body(14, 800), h: 32 });

	const x = 60;
	const w = W - 120;
	const COL = d.manual ? { pts: x + w - 70 } : { k: x + w - 560, d: x + w - 470, a: x + w - 380, acs: x + w - 250, pts: x + w - 80 };
	const cab = 216;
	K.fillSkew(ctx, x, cab, w, 38, "#0B0D12", 14);
	text(ctx, "JOGADOR", x + 120, cab + 25, { font: body(13, 800), color: C.muted, spacing: 3 });
	for (const [k, l] of [
		["k", "K"],
		["d", "D"],
		["a", "A"],
		["acs", "ACS"],
		["pts", "PONTOS"],
	])
		if (COL[k]) text(ctx, l, COL[k], cab + 25, { font: body(13, 800), color: C.muted, align: "center", spacing: 3 });
	let y = cab + 50;
	const rowH = 56;
	for (const team of ["red", "blue"]) {
		const cor = TEAM[team].cor;
		for (const p of d[team]) {
			K.fillSkew(ctx, x, y, w, rowH - 6, p.mvp ? "rgba(245,196,81,0.16)" : "rgba(18,21,28,0.88)", 14);
			fadeImg(ctx, imgs.get(p.card), x, y, w * 0.42, rowH - 6, { alpha: 0.4, de: 0.2, ate: 1, caminho: () => K.skewRect(ctx, x, y, w, rowH - 6, 14) });
			K.fillSkew(ctx, x, y, 26, rowH - 6, cor, 14);
			const ag = imgs.get(p.agentIcon) ?? imgs.get(p.avatar);
			if (ag) ctx.drawImage(ag, x + 50, y + 3, rowH - 12, rowH - 12);
			sombra(ctx, () => {
				text(ctx, p.nome, x + 120, y + 25, { font: body(21, 800), color: "#fff", maxW: (COL.k ?? COL.pts) - x - 200 });
				text(ctx, p.riot ?? "", x + 120, y + 44, { font: body(12, 600), color: "rgba(255,255,255,0.55)", maxW: (COL.k ?? COL.pts) - x - 200 });
			});
			if (p.mvp) {
				ctx.font = body(21, 800);
				const nw = Math.min(ctx.measureText(p.nome).width, (COL.k ?? COL.pts) - x - 300);
				chipSkew(ctx, "MVP", x + 132 + nw, y + 5, { bg: C.gold, color: "#1b1405", font: body(12, 800), h: 26 });
			}
			if (!d.manual) {
				italico(ctx, COL.k, y + 37, String(p.k), { font: title(40, 700), color: "#fff", align: "center" });
				italico(ctx, COL.d, y + 37, String(p.d), { font: title(40, 700), color: D_COR, align: "center" });
				italico(ctx, COL.a, y + 37, String(p.a), { font: title(40, 700), color: "rgba(255,255,255,0.7)", align: "center" });
				italico(ctx, COL.acs, y + 37, String(p.acs), { font: title(40, 700), color: "#fff", align: "center" });
			}
			const dl = p.delta ?? 0;
			italico(ctx, COL.pts, y + 38, `${dl > 0 ? "+" : ""}${dl}`, { font: title(42, 700), color: dl > 0 ? C.green : dl < 0 ? C.red : C.muted, align: "center" });
			y += rowH;
		}
		y += 10;
	}
	return K.encode(canvas, d.formato);
}

async function resultadoVidro(d) {
	const { canvas, ctx } = novo("vidro");
	const imgs = await K.preload([...d.red, ...d.blue].flatMap((p) => [p.avatar, p.agentIcon, p.card]));
	await K.mapBackground(ctx, mapSplash(mapUuid(d.mapa)));
	K.glass(ctx, W / 2 - 430, 34, 860, 150, 40);
	text(ctx, "Time A", W / 2 - 390, 100, { font: body(24, 700), color: "rgba(255,255,255,0.7)" });
	text(ctx, String(d.placar.red), W / 2 - 150, 150, { font: body(96, 800), color: d.vencedor === "red" ? C.red : "rgba(255,255,255,0.45)", align: "right", spacing: -3 });
	text(ctx, d.mapa, W / 2, 98, { font: body(24, 800), color: "#fff", align: "center" });
	text(ctx, `Mix #${d.numero}${d.duracaoMin ? ` · ${d.duracaoMin} min` : ""}`, W / 2, 128, { font: body(16, 500), color: "rgba(255,255,255,0.55)", align: "center" });
	text(ctx, String(d.placar.blue), W / 2 + 150, 150, { font: body(96, 800), color: d.vencedor === "blue" ? C.blue : "rgba(255,255,255,0.45)", spacing: -3 });
	text(ctx, "Time B", W / 2 + 390, 100, { font: body(24, 700), color: "rgba(255,255,255,0.7)", align: "right" });
	if (d.vencedor) chip(ctx, `Vitória do ${NOME_VIDRO[d.vencedor]}`, W / 2, 196, { align: "center", ponto: TEAM[d.vencedor].cor, font: body(16, 800), h: 38 });

	const gap = 28;
	const cw = (W - 128 - gap) / 2;
	for (const [i, team] of ["red", "blue"].entries()) {
		const x = 64 + i * (cw + gap);
		const y = 254;
		const ch = 610;
		K.glass(ctx, x, y, cw, ch, 32);
		const COL = d.manual ? { pts: x + cw - 60 } : { k: x + cw - 330, d: x + cw - 270, a: x + cw - 210, acs: x + cw - 135, pts: x + cw - 56 };
		chip(ctx, NOME_VIDRO[team], x + 22, y + 20, { ponto: TEAM[team].cor, font: body(18, 800), h: 38 });
		for (const [k, l] of [
			["k", "K"],
			["d", "D"],
			["a", "A"],
			["acs", "ACS"],
			["pts", "Pts"],
		])
			if (COL[k]) text(ctx, l, COL[k], y + 46, { font: body(14, 700), color: "rgba(255,255,255,0.5)", align: "center" });
		const rowH = Math.min(100, (ch - 90 - (d[team].length - 1) * 8) / Math.max(1, d[team].length));
		d[team].forEach((p, s) => {
			const ry = y + 76 + s * (rowH + 8);
			ctx.beginPath();
			ctx.roundRect(x + 16, ry, cw - 32, rowH, 20);
			ctx.fillStyle = p.mvp ? "rgba(245,196,81,0.12)" : "rgba(255,255,255,0.045)";
			ctx.fill();
			fadeImg(ctx, imgs.get(p.card), x + 16, ry, (cw - 32) * 0.5, rowH, {
				alpha: 0.35,
				de: 0.15,
				ate: 1,
				caminho: () => {
					ctx.beginPath();
					ctx.roundRect(x + 16, ry, cw - 32, rowH, 20);
				},
			});
			const ag = imgs.get(p.agentIcon) ?? imgs.get(p.avatar);
			if (ag) {
				ctx.save();
				ctx.beginPath();
				ctx.roundRect(x + 30, ry + 12, rowH - 24, rowH - 24, 16);
				ctx.clip();
				ctx.fillStyle = "rgba(255,255,255,0.08)";
				ctx.fillRect(x + 30, ry + 12, rowH - 24, rowH - 24);
				ctx.drawImage(ag, x + 30, ry + 12, rowH - 24, rowH - 24);
				ctx.restore();
			}
			const nx = x + 30 + rowH - 8;
			const nmax = (COL.k ?? COL.pts) - nx - 40;
			text(ctx, p.nome, nx, ry + rowH / 2 - 2, { font: body(21, 800), color: "#fff", maxW: nmax - (p.mvp ? 70 : 0) });
			text(ctx, p.riot ?? "", nx, ry + rowH / 2 + 22, { font: body(13, 500), color: "rgba(255,255,255,0.5)", maxW: nmax });
			if (p.mvp) chip(ctx, "MVP", (COL.k ?? COL.pts) - 34, ry + rowH / 2 - 30, { align: "right", bg: C.gold, cor: "#1b1405", font: body(12, 800), h: 26 });
			if (!d.manual) {
				text(ctx, String(p.k), COL.k, ry + rowH / 2 + 10, { font: body(28, 800), color: "#fff", align: "center" });
				text(ctx, String(p.d), COL.d, ry + rowH / 2 + 10, { font: body(28, 800), color: D_COR, align: "center" });
				text(ctx, String(p.a), COL.a, ry + rowH / 2 + 10, { font: body(28, 700), color: "rgba(255,255,255,0.65)", align: "center" });
				text(ctx, String(p.acs), COL.acs, ry + rowH / 2 + 10, { font: body(26, 800), color: "#fff", align: "center" });
			}
			const dl = p.delta ?? 0;
			chip(ctx, `${dl > 0 ? "+" : ""}${dl}`, COL.pts, ry + rowH / 2 - 17, { align: "center", font: body(17, 800), h: 34, cor: dl > 0 ? C.green : dl < 0 ? "#FF6B76" : "#fff", bg: dl > 0 ? "rgba(43,213,118,0.14)" : dl < 0 ? "rgba(255,70,85,0.16)" : "rgba(255,255,255,0.1)" });
		});
	}
	return K.encode(canvas, d.formato);
}

async function rankingEsports(d) {
	const { canvas, ctx } = novo("esports");
	const rows = d.rows.slice(0, 10);
	const imgs = await K.preload([...rows.flatMap((r) => [r.avatar, r.riot?.rank?.icone]), d.cards?.get(rows[0]?.userId), ...rows.map((r) => d.banners?.get(r.userId))]);
	const accent = d.accent ?? C.red;
	K.background(ctx, { left: accent, right: null });
	K.header(ctx, String(d.titulo).toUpperCase(), d.subtitulo, accent, { y: 108 });
	if (!rows.length) {
		italico(ctx, W / 2, 500, "NINGUÉM JOGOU AINDA", { font: title(80, 700), color: C.dim, align: "center" });
		return K.encode(canvas, d.formato);
	}
	const r1 = rows[0];
	const sx = 50;
	const sy = 180;
	const sw = 500;
	const sh = 680;
	K.fillSkew(ctx, sx, sy, sw, sh, "#12151C", 60);
	pintaNoCaminho(ctx, () => K.skewRect(ctx, sx, sy, sw, sh, 60), imgs.get(d.cards?.get(r1.userId)), sx, sy, sw, sh);
	ctx.save();
	K.skewRect(ctx, sx, sy, sw, sh, 60);
	ctx.clip();
	const g = ctx.createLinearGradient(0, sy + sh * 0.3, 0, sy + sh);
	g.addColorStop(0, "rgba(10,12,16,0)");
	g.addColorStop(1, "rgba(10,12,16,0.96)");
	ctx.fillStyle = g;
	ctx.fillRect(sx, sy, sw, sh);
	ctx.restore();
	K.skewRect(ctx, sx, sy, sw, sh, 60);
	ctx.strokeStyle = MEDALHAS[0];
	ctx.lineWidth = 4;
	ctx.stroke();
	italico(ctx, sx + 80, sy + 110, "#1", { font: title(130, 700), color: MEDALHAS[0] });
	crown(ctx, sx + sw - 120, sy + 30, 56, MEDALHAS[0]);
	circleImage(ctx, imgs.get(r1.avatar), sx + 116, sy + sh - 272, 50, MEDALHAS[0], 4);
	sombra(ctx, () => {
		italico(ctx, sx + 66, sy + sh - 168, String(r1.username ?? r1.userId).toUpperCase(), { font: title(tamanhoQueCabe(ctx, String(r1.username ?? r1.userId).toUpperCase(), sw - 130, 64, 34, 1), 700), color: "#fff", maxW: sw - 120, spacing: 1 });
		text(ctx, `${d.metricLabel ?? "ELO"} · ${r1.partidas} PARTIDAS · ${r1.winrate}% WR`, sx + 66, sy + sh - 136, { font: body(13, 800), color: "rgba(255,255,255,0.7)", spacing: 2 });
	}, 16);
	italico(ctx, sx + 40, sy + sh - 36, valor(r1, d.metric), { font: title(116, 700), color: accent });
	const x = 600;
	const w = W - 40 - x;
	const rh = 66;
	rows.slice(1).forEach((r, i) => {
		const y = 180 + i * (rh + 10);
		const pos = i + 2;
		const medal = MEDALHAS[pos - 1];
		K.fillSkew(ctx, x, y, w, rh, "#12151C", 16);
		const banner = imgs.get(d.banners?.get(r.userId));
		fadeImg(ctx, banner, x, y, w * 0.6, rh, { alpha: 0.6, de: 0.2, ate: 1, caminho: () => K.skewRect(ctx, x, y, w, rh, 16) });
		K.fillSkew(ctx, x, y, 84, rh, medal ?? "#1F2430", 16);
		italico(ctx, x + 46, y + rh / 2 + 15, String(pos), { font: title(46, 700), color: medal ? "#1b1405" : "#fff", align: "center" });
		circleImage(ctx, imgs.get(r.avatar), x + 126, y + rh / 2, 24, null);
		sombra(ctx, () => {
			italico(ctx, x + 166, y + rh / 2 + 6, String(r.username ?? r.userId).toUpperCase(), { font: title(38, 700), color: "#fff", maxW: w - 520, spacing: 1 });
			text(ctx, `${r.partidas} partidas · ${r.winrate}% WR`, x + 170, y + rh / 2 + 25, { font: body(12, 700), color: "rgba(255,255,255,0.6)" });
		});
		const ri = imgs.get(r.riot?.rank?.icone);
		if (ri) ctx.drawImage(ri, x + w - 240, y + 11, 44, 44);
		italico(ctx, x + w - 40, y + rh / 2 + 15, valor(r, d.metric), { font: title(48, 700), color: "#fff", align: "right" });
	});
	return K.encode(canvas, d.formato);
}

async function rankingVidro(d) {
	const { canvas, ctx } = novo("vidro");
	const rows = d.rows.slice(0, 10);
	const imgs = await K.preload([...rows.flatMap((r) => [r.avatar, r.riot?.rank?.icone]), ...rows.slice(0, 3).map((r) => d.cards?.get(r.userId)), ...rows.map((r) => d.banners?.get(r.userId))]);
	K.background(ctx, { left: d.accent ?? C.red, right: "#7C5CFF" });
	cabecalhoVidro(ctx, d.titulo, d.subtitulo);
	if (!rows.length) {
		text(ctx, "Ninguém jogou ainda nesta temporada.", W / 2, 500, { font: body(40, 700), color: "rgba(255,255,255,0.5)", align: "center" });
		return K.encode(canvas, d.formato);
	}
	const pw = 250;
	[1, 0, 2].forEach((idx, slot) => {
		const r = rows[idx];
		if (!r) return;
		const x = 64 + slot * (pw + 20);
		const first = idx === 0;
		const y = first ? 180 : 230;
		const h = first ? 680 : 630;
		K.glass(ctx, x, y, pw, h, 32, { tint: first ? "rgba(255,255,255,0.11)" : "rgba(255,255,255,0.07)" });
		const art = imgs.get(d.cards?.get(r.userId));
		const ah = h * 0.52;
		ctx.save();
		ctx.beginPath();
		ctx.roundRect(x + 12, y + 12, pw - 24, ah, 24);
		ctx.clip();
		if (art) K.cover(ctx, art, x + 12, y + 12, pw - 24, ah);
		else {
			ctx.fillStyle = `${MEDALHAS[idx]}33`;
			ctx.fillRect(x + 12, y + 12, pw - 24, ah);
		}
		ctx.restore();
		chip(ctx, `#${idx + 1}`, x + 26, y + 26, { bg: MEDALHAS[idx], cor: "#1b1405", font: body(18, 800), h: 36 });
		circleImage(ctx, imgs.get(r.avatar), x + pw / 2, y + ah + 12, 40, "#fff", 3);
		text(ctx, r.username ?? r.userId, x + pw / 2, y + ah + 92, { font: body(24, 800), color: "#fff", align: "center", maxW: pw - 30 });
		text(ctx, r.riot ? `${r.riot.nome}${r.riot.tag ? `#${r.riot.tag}` : ""}` : "", x + pw / 2, y + ah + 118, { font: body(14, 500), color: "rgba(255,255,255,0.5)", align: "center", maxW: pw - 30 });
		text(ctx, valor(r, d.metric), x + pw / 2, y + h - 64, { font: body(first ? 64 : 54, 800), color: first ? (d.accent ?? "#fff") : "#fff", align: "center", spacing: -2 });
		text(ctx, `${d.metricLabel ?? "ELO"} · ${r.winrate}% WR`, x + pw / 2, y + h - 30, { font: body(14, 600), color: "rgba(255,255,255,0.55)", align: "center" });
	});
	const x = 900;
	const w = W - 64 - x;
	const rh = 86;
	rows.slice(3).forEach((r, i) => {
		const y = 180 + i * (rh + 12);
		const p = { nome: r.username ?? r.userId, riot: `${r.partidas} partidas · ${r.winrate}% WR`, avatar: r.avatar, card: d.banners?.get(r.userId) };
		text(ctx, String(i + 4), x - 6, y + rh / 2 + 12, { font: body(30, 800), color: "rgba(255,255,255,0.45)", align: "right" });
		linhaVidro(ctx, imgs, p, x + 16, y, w - 16, rh, "rgba(255,255,255,0.7)", { direita: 150 });
		chip(ctx, valor(r, d.metric), x + w - 18, y + rh / 2 - 19, { align: "right", font: body(20, 800), h: 38, bg: "rgba(255,255,255,0.12)" });
	});
	return K.encode(canvas, d.formato);
}

const E = require("./estilos2");

module.exports = {
	fila: { esports: filaEsports, vidro: filaVidro, ...E.fila },
	entrada: { esports: entradaEsports, vidro: entradaVidro, ...E.entrada },
	veto: { esports: vetoEsports, vidro: vetoVidro, ...E.veto },
	partida: { esports: partidaEsports, vidro: partidaVidro, ...E.partida },
	resultado: { esports: resultadoEsports, vidro: resultadoVidro, ...E.resultado },
	ranking: { esports: rankingEsports, vidro: rankingVidro, ...E.ranking },
	perfil: { ...E.perfil },
};
