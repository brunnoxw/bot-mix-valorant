const { createCanvas } = require("@napi-rs/canvas");
const K = require("./kit");

const { W, H, C, body, title, text, fillRR, circleImage, pill } = K;
const VERDE = "#3CCB8A";
const VERMELHO = "#FF5A67";

function faixaBanner(ctx, banner) {
	if (!banner) return;
	ctx.save();
	K.rr(ctx, 10, 10, W - 20, 370, 26);
	ctx.clip();
	ctx.globalAlpha = 0.5;
	K.cover(ctx, banner, 0, 0, W, 380);
	ctx.globalAlpha = 1;
	const g = ctx.createLinearGradient(0, 0, 0, 380);
	g.addColorStop(0, "rgba(10,14,19,0.2)");
	g.addColorStop(1, C.bg);
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, W, 380);
	ctx.restore();
}

function imagemSumindo(ctx, image, x, y, w, h, alpha) {
	if (!image) return;
	const off = createCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
	const o = off.getContext("2d");
	K.cover(o, image, 0, 0, w, h);
	o.globalCompositeOperation = "destination-in";
	const g = o.createLinearGradient(0, 0, w, 0);
	g.addColorStop(0, "rgba(0,0,0,1)");
	g.addColorStop(1, "rgba(0,0,0,0)");
	o.fillStyle = g;
	o.fillRect(0, 0, w, h);
	ctx.save();
	ctx.globalAlpha = alpha;
	ctx.drawImage(off, x, y, w, h);
	ctx.restore();
}

function curvaRR(ctx, valores, x, y, w, h, cor) {
	if (valores.length < 2) {
		text(ctx, "Sem histórico de RR ainda", x, y + h / 2 + 6, { font: body(16, 600), color: C.dim });
		return;
	}
	const min = Math.min(...valores);
	const max = Math.max(...valores);
	const faixa = Math.max(1, max - min);
	const pt = (v, i) => [x + (i / (valores.length - 1)) * w, y + h - ((v - min) / faixa) * h];
	ctx.save();
	ctx.beginPath();
	valores.forEach((v, i) => {
		const [px, py] = pt(v, i);
		i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
	});
	ctx.lineTo(x + w, y + h);
	ctx.lineTo(x, y + h);
	ctx.closePath();
	const g = ctx.createLinearGradient(0, y, 0, y + h);
	g.addColorStop(0, `${cor}55`);
	g.addColorStop(1, `${cor}00`);
	ctx.fillStyle = g;
	ctx.fill();
	ctx.beginPath();
	valores.forEach((v, i) => {
		const [px, py] = pt(v, i);
		i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
	});
	ctx.strokeStyle = cor;
	ctx.lineWidth = 3;
	ctx.lineJoin = "round";
	ctx.stroke();
	const [ux, uy] = pt(valores.at(-1), valores.length - 1);
	ctx.beginPath();
	ctx.arc(ux, uy, 5, 0, Math.PI * 2);
	ctx.fillStyle = cor;
	ctx.fill();
	ctx.restore();
}

const sinal = (n) => (n > 0 ? `+${n}` : `${n}`);

async function renderHistoricoRiot(d) {
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	K.usarEstilo(ctx, "classico");
	const h = d.historico;
	const accent = d.accent ?? C.red;
	const imgs = await K.preload([
		d.avatar,
		d.banner,
		h.atual.icone,
		h.pico?.icone,
		...h.partidas.flatMap((p) => [p.agenteIcone, p.mapaImg]),
		...h.agentes.map((a) => a.icone),
		...h.atos.map((a) => a.icone),
	]);

	K.background(ctx, { left: accent, right: null });
	faixaBanner(ctx, imgs.get(d.banner));

	circleImage(ctx, imgs.get(d.avatar), 168, 196, 104, accent, 6);
	const nomeW = 1040 - 300;
	ctx.font = title(96, 700);
	const nome = K.fit(ctx, h.conta.nome.toUpperCase(), nomeW - 140);
	text(ctx, nome, 300, 200, { font: title(96, 700), color: "#fff", spacing: 1 });
	ctx.font = title(96, 700);
	ctx.letterSpacing = "1px";
	const nw = ctx.measureText(nome).width;
	ctx.letterSpacing = "0px";
	if (h.conta.tag) text(ctx, `#${h.conta.tag}`, 300 + nw + 14, 200, { font: title(56, 600), color: C.muted });
	text(ctx, `${d.nomeDiscord} · nível ${h.conta.nivel} · ${h.conta.regiao}`, 304, 242, { font: body(24, 600), color: C.muted, maxW: nomeW });
	pill(ctx, "HISTÓRICO NA RIOT · COMPETITIVO", 304, 266, { font: body(15, 800), bg: `${accent}26`, color: accent, border: `${accent}66`, h: 34 });

	const bx = 1090;
	const bw = 446;
	fillRR(ctx, bx, 56, bw, 312, 24, "rgba(17,24,33,0.88)", C.border);
	const ri = imgs.get(h.atual.icone);
	if (ri) ctx.drawImage(ri, bx + 20, 76, 128, 128);
	text(ctx, "RANK ATUAL", bx + 166, 108, { font: body(14, 800), color: C.muted, spacing: 2 });
	text(ctx, h.atual.nome, bx + 164, 160, { font: title(54, 700), color: "#fff", maxW: bw - 186 });
	if (h.atual.tier >= 3) {
		const barX = bx + 166;
		const barW = bw - 190;
		fillRR(ctx, barX, 178, barW, 10, 5, "rgba(255,255,255,0.08)");
		fillRR(ctx, barX, 178, Math.max(10, (barW * Math.min(100, h.atual.rr)) / 100), 10, 5, h.atual.cor);
		text(ctx, `${h.atual.rr} RR`, barX, 214, { font: body(18, 800), color: "#fff" });
		if (h.atual.ultima) text(ctx, `${sinal(h.atual.ultima)} na última`, barX + barW, 214, { font: body(17, 700), color: h.atual.ultima > 0 ? VERDE : VERMELHO, align: "right" });
	} else if (h.atual.faltam) text(ctx, `Faltam ${h.atual.faltam} partida(s) para ranquear`, bx + 166, 206, { font: body(17, 600), color: C.muted });
	const pi = h.pico ? imgs.get(h.pico.icone) : null;
	if (pi) ctx.drawImage(pi, bx + 22, 226, 34, 34);
	text(ctx, h.pico ? `Pico: ${h.pico.nome}${h.pico.ato ? ` · ${h.pico.ato}` : ""}` : "Sem pico registrado", bx + (pi ? 66 : 24), 250, { font: body(17, 600), color: C.muted, maxW: bw - 90 });
	text(ctx, "RR NAS ÚLTIMAS PARTIDAS", bx + 24, 288, { font: body(12, 800), color: C.dim, spacing: 2 });
	curvaRR(ctx, h.curva, bx + 24, 298, bw - 48, 52, accent);

	const r = h.resumo;
	const tiles = [
		["PARTIDAS", r.partidas, r.partidas ? `${r.vitorias}V · ${r.derrotas}D` : "nenhuma recente"],
		["WINRATE", `${r.winrate}%`, ""],
		["K/D", Number(r.kd).toFixed(2), r.kda],
		["ACS", r.acs, "média"],
		["HS%", `${r.hs}%`, ""],
		["ADR", r.adr, "dano por round"],
	];
	const tg = 16;
	const tw = (W - 128 - tg * 5) / 6;
	tiles.forEach(([l, v, s], i) => {
		const x = 64 + i * (tw + tg);
		fillRR(ctx, x, 400, tw, 136, 20, C.panel, C.border);
		text(ctx, l, x + tw / 2, 436, { font: body(14, 800), color: C.muted, align: "center", spacing: 2 });
		text(ctx, String(v), x + tw / 2, 502, { font: title(62, 700), color: i === 1 && r.partidas ? (r.winrate >= 50 ? VERDE : VERMELHO) : "#fff", align: "center" });
		if (s) text(ctx, s, x + tw / 2, 524, { font: body(14, 600), color: C.dim, align: "center", maxW: tw - 16 });
	});

	const lx = 64;
	const lw = 990;
	text(ctx, "ÚLTIMAS COMPETITIVAS", lx + 2, 580, { font: body(15, 800), color: C.muted, spacing: 2 });
	if (!h.partidas.length) {
		fillRR(ctx, lx, 596, lw, 250, 20, "rgba(17,24,33,0.6)", C.border);
		text(ctx, "Nenhuma competitiva recente encontrada.", lx + lw / 2, 730, { font: body(22, 600), color: C.dim, align: "center" });
	}
	h.partidas.forEach((p, i) => {
		const y = 596 + i * 43;
		const rh = 38;
		const cor = p.venceu === true ? VERDE : p.venceu === false ? VERMELHO : C.muted;
		fillRR(ctx, lx, y, lw, rh, 10, "rgba(17,24,33,0.85)");
		ctx.save();
		K.rr(ctx, lx, y, lw, rh, 10);
		ctx.clip();
		imagemSumindo(ctx, imgs.get(p.mapaImg), lx + 6, y, 360, rh, 0.35);
		ctx.fillStyle = cor;
		ctx.fillRect(lx, y, 6, rh);
		ctx.restore();
		const ag = imgs.get(p.agenteIcone);
		if (ag) ctx.drawImage(ag, lx + 16, y + 3, 32, 32);
		text(ctx, p.mapa.toUpperCase(), lx + 60, y + 29, { font: title(30, 700), color: "#fff", maxW: 170 });
		text(ctx, p.venceu === true ? "VITÓRIA" : p.venceu === false ? "DERROTA" : "EMPATE", lx + 250, y + 26, { font: body(15, 800), color: cor, spacing: 1 });
		text(ctx, `${p.placar[0]} : ${p.placar[1]}`, lx + 400, y + 29, { font: title(30, 700), color: "#fff", align: "center" });
		text(ctx, `${p.k} / ${p.d} / ${p.a}`, lx + 540, y + 26, { font: body(17, 700), color: "#fff", align: "center" });
		text(ctx, `${p.acs} ACS`, lx + 670, y + 26, { font: body(16, 600), color: C.muted, align: "center" });
		if (p.rr != null) text(ctx, `${sinal(p.rr)} RR`, lx + 810, y + 28, { font: title(28, 700), color: p.rr > 0 ? VERDE : p.rr < 0 ? VERMELHO : C.muted, align: "center" });
		text(ctx, p.quando, lx + lw - 16, y + 26, { font: body(14, 600), color: C.dim, align: "right" });
	});

	const ax = 1078;
	const aw = W - 64 - ax;
	text(ctx, "AGENTES", ax + 2, 580, { font: body(15, 800), color: C.muted, spacing: 2 });
	if (!h.agentes.length) text(ctx, "—", ax + 2, 630, { font: body(20, 600), color: C.dim });
	h.agentes.forEach((a, i) => {
		const y = 596 + i * 56;
		fillRR(ctx, ax, y, aw, 48, 12, "rgba(17,24,33,0.85)", C.border);
		const ic = imgs.get(a.icone);
		if (ic) ctx.drawImage(ic, ax + 8, y + 6, 36, 36);
		text(ctx, a.nome.toUpperCase(), ax + 56, y + 34, { font: title(30, 700), color: "#fff", maxW: 150 });
		text(ctx, `${a.partidas}p · ${a.winrate}% WR · ${a.acs} ACS`, ax + aw - 14, y + 30, { font: body(14, 600), color: C.muted, align: "right" });
	});

	text(ctx, "ATOS ANTERIORES", ax + 2, 792, { font: body(15, 800), color: C.muted, spacing: 2 });
	const atos = h.atos.slice(0, 6);
	if (!atos.length) text(ctx, "Sem atos ranqueados", ax + 2, 836, { font: body(18, 600), color: C.dim });
	const passo = atos.length ? Math.min(78, aw / atos.length) : 0;
	atos.forEach((a, i) => {
		const x = ax + i * passo + passo / 2;
		const ic = imgs.get(a.icone);
		if (ic) ctx.drawImage(ic, x - 20, 802, 40, 40);
		text(ctx, a.ato, x, 862, { font: body(12, 700), color: C.dim, align: "center" });
	});

	K.frame(ctx);
	return K.encode(canvas, d.formato);
}

module.exports = { renderHistoricoRiot };
