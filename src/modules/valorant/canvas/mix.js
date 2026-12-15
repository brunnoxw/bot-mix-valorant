const { createCanvas } = require("@napi-rs/canvas");
const K = require("./kit");
const L = require("./layouts");
const { mapSplash, mapUuid } = require("../services/assets");

const { W, H, C, TEAM, body, title, text, fillRR, circleImage, dashedCircle, crown, pill } = K;

const media = (list) => (list.length ? Math.round(list.reduce((a, p) => a + (p.elo ?? 0), 0) / list.length) : 0);

function shadowed(ctx, fn, blur = 10) {
	ctx.save();
	ctx.shadowColor = "rgba(0,0,0,0.85)";
	ctx.shadowBlur = blur;
	fn();
	ctx.restore();
}

function bannerBackdrop(ctx, banner, x, y, w, h, r, { strength = 1 } = {}) {
	ctx.save();
	K.rr(ctx, x, y, w, h, r);
	ctx.clip();
	K.cover(ctx, banner, x, y, w, h);
	const g = ctx.createLinearGradient(x, 0, x + w, 0);
	g.addColorStop(0, `rgba(8,11,15,${Math.min(1, 0.25 * strength)})`);
	g.addColorStop(0.42, `rgba(8,11,15,${Math.min(1, 0.55 * strength)})`);
	g.addColorStop(0.68, `rgba(8,11,15,${Math.min(1, 0.88 * strength)})`);
	g.addColorStop(1, `rgba(8,11,15,${Math.min(1, 0.94 * strength)})`);
	ctx.fillStyle = g;
	ctx.fillRect(x, y, w, h);
	const v = ctx.createLinearGradient(0, y, 0, y + h);
	v.addColorStop(0, "rgba(8,11,15,0)");
	v.addColorStop(1, "rgba(8,11,15,0.45)");
	ctx.fillStyle = v;
	ctx.fillRect(x, y, w, h);
	ctx.restore();
}

function playerRow(ctx, imgs, p, x, y, w, h, cor, idx) {
	const pad = 14;
	const r = (h - 26) / 2;
	const cx = x + 52 + r;
	const cy = y + h / 2;
	if (!p) {
		fillRR(ctx, x, y, w, h, 16, C.panel, C.border);
		text(ctx, String(idx + 1), x + 26, y + h / 2 + 1, { font: title(34, 600), color: C.dim, align: "center", baseline: "middle" });
		dashedCircle(ctx, cx, cy, r, "rgba(255,255,255,0.18)");
		text(ctx, "VAGA LIVRE", cx + r + 20, cy + 2, { font: title(34, 600), color: "rgba(255,255,255,0.22)", baseline: "middle", spacing: 1 });
		ctx.save();
		ctx.setLineDash([8, 7]);
		fillRR(ctx, x + 1, y + 1, w - 2, h - 2, 16, null, "rgba(255,255,255,0.06)", 1.5);
		ctx.restore();
		return;
	}

	const banner = imgs.get(p.card);
	fillRR(ctx, x, y, w, h, 16, C.panel);
	if (banner) bannerBackdrop(ctx, banner, x, y, w, h, 16);
	ctx.save();
	K.rr(ctx, x, y, w, h, 16);
	ctx.clip();
	ctx.fillStyle = cor;
	ctx.fillRect(x, y, 6, h);
	ctx.restore();
	fillRR(ctx, x, y, w, h, 16, null, banner ? `${cor}55` : C.border, 1.5);

	shadowed(ctx, () => text(ctx, String(idx + 1), x + 28, y + h / 2 + 1, { font: title(34, 600), color: banner ? "rgba(255,255,255,0.75)" : C.dim, align: "center", baseline: "middle" }));
	circleImage(ctx, imgs.get(p.avatar), cx, cy, r, p.capitao ? C.gold : `${cor}DD`, 3);
	if (p.capitao) {
		fillRR(ctx, cx + r - 22, cy - r - 8, 30, 26, 8, C.gold);
		crown(ctx, cx + r - 17, cy - r - 4, 20, "#1b1405");
	}

	const eloW = 104;
	const rankSize = h - 34;
	const rankX = x + w - pad - eloW - 12 - rankSize;
	shadowed(ctx, () => {
		text(ctx, String(p.elo), x + w - pad - eloW / 2, cy + 4, { font: title(54, 700), color: C.text, align: "center", baseline: "middle" });
		text(ctx, "PONTOS", x + w - pad - eloW / 2, cy + h / 2 - 12, { font: body(12, 700), color: C.muted, align: "center", spacing: 2 });
	});
	const rankImg = imgs.get(p.tierIcon);
	if (rankImg) ctx.drawImage(rankImg, rankX, cy - rankSize / 2 - 6, rankSize, rankSize);
	text(ctx, p.tierNome, rankX + rankSize / 2, cy + rankSize / 2 + 6, { font: body(12, 700), color: C.muted, align: "center", maxW: rankSize + 40 });

	const nx = cx + r + 18;
	const nameW = rankX - nx - 24;
	shadowed(ctx, () => {
		text(ctx, p.nome, nx, cy - 4, { font: body(Math.min(28, h * 0.3), 800), color: "#fff", maxW: nameW });
		text(ctx, p.riot ?? "", nx, cy + 24, { font: body(17, 600), color: banner ? "rgba(236,242,248,0.8)" : C.muted, maxW: nameW });
	});

}

function teamHeader(ctx, x, y, w, team, info, extra) {
	const cor = TEAM[team].cor;
	const g = ctx.createLinearGradient(x, 0, x + w, 0);
	g.addColorStop(0, team === "red" ? cor : `${cor}33`);
	g.addColorStop(1, team === "red" ? `${cor}33` : cor);
	fillRR(ctx, x, y, w, 62, 14, g);
	const alignL = team === "red";
	text(ctx, TEAM[team].nome, alignL ? x + 22 : x + w - 22, y + 44, { font: title(46, 700), color: "#fff", align: alignL ? "left" : "right", spacing: 1 });
	text(ctx, info, alignL ? x + w - 20 : x + 20, y + 40, { font: body(19, 700), color: "rgba(255,255,255,0.92)", align: alignL ? "right" : "left" });
	if (extra) pill(ctx, extra, alignL ? x + 22 : x + w - 22, y + 74, { align: alignL ? "left" : "right", font: body(16, 800), bg: `${cor}26`, color: cor, h: 30, border: `${cor}55` });
}

function vsColumn(ctx, cx, top, bottom, forcaRed, forcaBlue) {
	const mid = (top + bottom) / 2;
	text(ctx, "VS", cx, mid + 20, { font: title(120, 700), color: "rgba(255,255,255,0.9)", align: "center" });
	const total = forcaRed + forcaBlue;
	if (!total) return;
	const barH = 220;
	const y0 = mid - barH - 60;
	const pr = forcaRed / total;
	fillRR(ctx, cx - 5, y0, 10, barH, 5, "rgba(255,255,255,0.08)");
	fillRR(ctx, cx - 5, y0, 10, barH * pr, 5, C.red);
	fillRR(ctx, cx - 5, y0 + barH * pr, 10, barH * (1 - pr), 5, C.blue);
	const diff = Math.abs(forcaRed - forcaBlue);
	text(ctx, `Δ ${diff}`, cx, mid + 80, { font: title(36, 600), color: diff <= 50 ? C.green : diff <= 150 ? C.gold : C.red, align: "center" });
	text(ctx, "FORÇA", cx, mid + 104, { font: body(13, 700), color: C.muted, align: "center", spacing: 2 });
}

async function renderQueue(d) {
	if (L.fila[d.estilo]) return L.fila[d.estilo](d);
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	K.usarEstilo(ctx, d.estilo);
	const players = [...d.red, ...d.blue];
	const imgs = await K.preload([...players.flatMap((p) => [p.avatar, p.tierIcon, p.card]), ...d.mapas.map((m) => mapSplash(mapUuid(m)))]);

	K.background(ctx);
	K.header(ctx, "FILA DO MIX", `${d.servidor} · ${d.tamanho}v${d.tamanho} · ${d.temporada}`, d.accent ?? C.red);

	const total = d.tamanho * 2;
	const n = players.length;
	text(ctx, `${n}`, W - 64 - 96, 128, { font: title(132, 700), color: n === total ? C.green : C.text, align: "right" });
	text(ctx, `/${total}`, W - 64, 128, { font: title(72, 600), color: C.muted, align: "right" });
	pill(ctx, `PRÓXIMO: MIX #${d.proximoMix}`, W - 64, 152, { align: "right", font: body(15, 800), bg: "rgba(255,255,255,0.07)", color: C.muted, h: 30 });

	const top = 214;
	const bottom = 812;
	const gap = 132;
	const colW = (W - 128 - gap) / 2;
	const xs = { red: 64, blue: 64 + colW + gap };
	const slotsTop = top + 116;
	const avail = bottom - slotsTop;
	const slotH = Math.min(104, (avail - (d.tamanho - 1) * 12) / d.tamanho);
	for (const team of ["red", "blue"]) {
		const list = d[team];
		teamHeader(ctx, xs[team], top, colW, team, `${list.length}/${d.tamanho} · MÉDIA ${media(list)} PTS`, list[0] ? `CAPITÃO: ${list[0].nome}` : "O 1º A ENTRAR É O CAPITÃO");
		for (let i = 0; i < d.tamanho; i++) playerRow(ctx, imgs, list[i], xs[team], slotsTop + i * (slotH + 12), colW, slotH, TEAM[team].cor, i);
	}
	vsColumn(ctx, W / 2, slotsTop, bottom, d.forcaRed, d.forcaBlue);

	text(ctx, "Conta Riot obrigatória", 66, 860, { font: body(19, 600), color: C.muted });
	ctx.font = body(19, 600);
	const livre = W - 64 - (66 + ctx.measureText("Conta Riot obrigatória").width + 40);
	const tw = 74;
	const th = 40;
	const thumbs = d.mapas.slice(0, Math.max(0, Math.floor((livre + 8) / (tw + 8))));
	let tx = W - 64 - thumbs.length * (tw + 8) + 8;
	for (const m of thumbs) {
		const im = imgs.get(mapSplash(mapUuid(m)));
		ctx.save();
		K.rr(ctx, tx, 832, tw, th, 8);
		ctx.clip();
		if (im) K.cover(ctx, im, tx, 832, tw, th);
		else {
			ctx.fillStyle = C.panel2;
			ctx.fillRect(tx, 832, tw, th);
		}
		ctx.fillStyle = "rgba(0,0,0,0.35)";
		ctx.fillRect(tx, 832, tw, th);
		ctx.restore();
		text(ctx, m.toUpperCase(), tx + tw / 2, 857, { font: title(20, 600), color: "#fff", align: "center", maxW: tw - 6 });
		tx += tw + 8;
	}
	return K.encode(canvas, d.formato);
}

async function renderVeto(d) {
	if (L.veto[d.estilo]) return L.veto[d.estilo](d);
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	K.usarEstilo(ctx, d.estilo);
	const imgs = await K.preload(d.mapas.map((m) => mapSplash(mapUuid(m.nome))));
	const vezCor = d.vez ? TEAM[d.vez].cor : C.gold;
	K.background(ctx, { left: d.vez === "red" ? C.red : null, right: d.vez === "blue" ? C.blue : null, accent: vezCor });

	const titulo = d.modo === "votacao" ? "VOTAÇÃO DE MAPA" : "VETO DE MAPAS";
	const escolhido = d.mapas.find((m) => m.status === "escolhido");
	const sub = escolhido
		? `Mix #${d.numero} · mapa definido: ${escolhido.nome}`
		: d.modo === "votacao"
			? `Mix #${d.numero} · todos os jogadores votam · ${d.totalVotos ?? 0} voto(s)`
			: `Mix #${d.numero} · vez do ${TEAM[d.vez]?.nome ?? ""}${d.capitaoVez ? ` (${d.capitaoVez})` : ""}`;
	K.header(ctx, titulo, sub, vezCor);
	if (d.ladoRed) {
		const ladoBlue = d.ladoRed === "ataque" ? "defesa" : "ataque";
		pill(ctx, `VERMELHO ${d.ladoRed.toUpperCase()}`, W - 64, 70, { align: "right", font: body(17, 800), bg: `${C.red}26`, color: C.red, border: `${C.red}66` });
		pill(ctx, `AZUL ${ladoBlue.toUpperCase()}`, W - 64, 112, { align: "right", font: body(17, 800), bg: `${C.blue}26`, color: C.blue, border: `${C.blue}66` });
	}

	const list = d.mapas;
	const gap = 20;
	const areaTop = 226;
	const areaH = 620;
	let best = null;
	for (let cols = 1; cols <= Math.min(6, list.length); cols++) {
		const rows = Math.ceil(list.length / cols);
		const cw = Math.min((W - 128 - (cols - 1) * gap) / cols, (areaH - (rows - 1) * gap) / rows / 0.5625);
		if (!best || cw > best.cw) best = { cols, rows, cw };
	}
	const { cols, rows, cw } = best;
	const ch = cw * 0.5625;
	const gridW = cols * cw + (cols - 1) * gap;
	const gridH = rows * ch + (rows - 1) * gap;
	const x0 = (W - gridW) / 2;
	const y0 = areaTop + (areaH - gridH) / 2;
	const maxVotos = Math.max(1, ...list.map((m) => m.votos ?? 0));

	list.forEach((m, i) => {
		const row = Math.floor(i / cols);
		const naLinha = Math.min(cols, list.length - row * cols);
		const x = x0 + ((cols - naLinha) * (cw + gap)) / 2 + (i % cols) * (cw + gap);
		const y = y0 + row * (ch + gap);
		const im = imgs.get(mapSplash(mapUuid(m.nome)));
		ctx.save();
		K.rr(ctx, x, y, cw, ch, 18);
		ctx.clip();
		if (im) K.cover(ctx, im, x, y, cw, ch);
		else {
			ctx.fillStyle = C.panel2;
			ctx.fillRect(x, y, cw, ch);
		}
		const g = ctx.createLinearGradient(0, y, 0, y + ch);
		g.addColorStop(0.35, "rgba(0,0,0,0)");
		g.addColorStop(1, "rgba(0,0,0,0.85)");
		ctx.fillStyle = g;
		ctx.fillRect(x, y, cw, ch);
		if (m.status === "banido") {
			ctx.fillStyle = "rgba(10,14,19,0.78)";
			ctx.fillRect(x, y, cw, ch);
		}
		ctx.restore();

		const nameSize = Math.max(30, Math.min(56, ch * 0.3));
		text(ctx, m.nome.toUpperCase(), x + 18, y + ch - 16, { font: title(nameSize, 700), color: m.status === "banido" ? "rgba(255,255,255,0.35)" : "#fff", spacing: 1 });

		if (m.status === "banido") {
			const cor = TEAM[m.time]?.cor ?? C.muted;
			ctx.save();
			ctx.translate(x + cw / 2, y + ch / 2 - 10);
			ctx.rotate(-0.18);
			fillRR(ctx, -cw * 0.34, -24, cw * 0.68, 48, 10, `${cor}22`, cor, 3);
			text(ctx, "BANIDO", 0, 3, { font: title(40, 700), color: cor, align: "center", baseline: "middle", spacing: 3 });
			ctx.restore();
			pill(ctx, `POR ${m.time === "red" ? "TIME A" : "TIME B"}`, x + cw - 12, y + 12, { align: "right", font: body(13, 800), bg: "rgba(0,0,0,0.6)", color: cor, h: 28, padX: 10 });
		} else if (m.status === "escolhido") {
			fillRR(ctx, x - 3, y - 3, cw + 6, ch + 6, 20, null, C.gold, 5);
			pill(ctx, "ESCOLHIDO", x + cw - 14, y + 14, { align: "right", font: body(15, 800), bg: C.gold, color: "#1b1405", h: 32 });
		} else {
			fillRR(ctx, x, y, cw, ch, 18, null, "rgba(255,255,255,0.12)", 2);
		}

		if (d.modo === "votacao" && m.status !== "banido") {
			const v = m.votos ?? 0;
			const bw = cw - 36;
			fillRR(ctx, x + 18, y + 18, bw, 12, 6, "rgba(0,0,0,0.55)");
			if (v) fillRR(ctx, x + 18, y + 18, Math.max(12, bw * (v / maxVotos)), 12, 6, C.gold);
			pill(ctx, `${v} VOTO${v === 1 ? "" : "S"}`, x + cw - 14, y + 42, { align: "right", font: body(15, 800), bg: "rgba(0,0,0,0.6)", color: "#fff", h: 30 });
		}
	});
	return K.encode(canvas, d.formato);
}

async function renderMatch(d) {
	if (L.partida[d.estilo]) return L.partida[d.estilo](d);
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	K.usarEstilo(ctx, d.estilo);
	const players = [...d.red, ...d.blue];
	const imgs = await K.preload(players.flatMap((p) => [p.avatar, p.tierIcon, p.card]));
	if (d.mapa) await K.mapBackground(ctx, mapSplash(mapUuid(d.mapa)));
	else K.background(ctx, { accent: C.gold });

	text(ctx, d.mapa ? d.mapa.toUpperCase() : `MIX #${d.numero}`, 64, 128, { font: title(120, 700), color: "#fff", spacing: 2 });
	text(ctx, d.mapa ? `MIX #${d.numero}` : "Escolha de lado e mapa", 68, 172, { font: body(24, 600), color: C.muted });
	pill(ctx, d.status, W - 64, 70, { align: "right", font: body(18, 800), bg: d.status === "EM JOGO" ? C.green : "rgba(255,255,255,0.1)", color: d.status === "EM JOGO" ? "#06210f" : C.text, h: 38, padX: 18 });

	const ladoAtual = (team) => {
		if (!d.ladoRed) return null;
		let lado = team === "red" ? d.ladoRed : d.ladoRed === "ataque" ? "defesa" : "ataque";
		if (d.ladosTrocados) lado = lado === "ataque" ? "defesa" : "ataque";
		return lado.toUpperCase();
	};

	const top = 236;
	const bottom = 830;
	const gap = 132;
	const colW = (W - 128 - gap) / 2;
	const xs = { red: 64, blue: 64 + colW + gap };
	const slotsTop = top + 116;
	const n = Math.max(d.red.length, d.blue.length, 1);
	const slotH = Math.min(100, (bottom - slotsTop - (n - 1) * 12) / n);
	for (const team of ["red", "blue"]) {
		const list = d[team];
		const lado = ladoAtual(team);
		teamHeader(ctx, xs[team], top, colW, team, `MÉDIA ${media(list)} PTS`, lado ? `${lado}${d.calls?.[team] ? " · CALL CRIADA" : ""}` : `CAPITÃO: ${list[0]?.nome ?? "-"}`);
		list.forEach((p, i) => playerRow(ctx, imgs, p, xs[team], slotsTop + i * (slotH + 12), colW, slotH, TEAM[team].cor, i));
	}
	vsColumn(ctx, W / 2, slotsTop, bottom, d.forcaRed, d.forcaBlue);
	return K.encode(canvas, d.formato);
}

async function renderResult(d) {
	if (L.resultado[d.estilo]) return L.resultado[d.estilo](d);
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	K.usarEstilo(ctx, d.estilo);
	const players = [...d.red, ...d.blue];
	const imgs = await K.preload(players.flatMap((p) => [p.avatar, p.agentIcon, p.tierIcon, p.card]));
	await K.mapBackground(ctx, mapSplash(mapUuid(d.mapa)), { darken: 0.66 });

	text(ctx, d.mapa.toUpperCase(), 64, 112, { font: title(96, 700), color: "#fff", spacing: 2 });
	text(ctx, `MIX #${d.numero}${d.duracaoMin ? ` · ${d.duracaoMin} min` : ""}${d.manual ? " · sem estatísticas" : ""}`, 68, 150, { font: body(22, 600), color: C.muted });
	const cx = W / 2;
	text(ctx, String(d.placar.red), cx - 40, 140, { font: title(150, 700), color: d.vencedor === "red" ? C.red : `${C.red}88`, align: "right" });
	text(ctx, ":", cx, 128, { font: title(110, 600), color: C.muted, align: "center" });
	text(ctx, String(d.placar.blue), cx + 40, 140, { font: title(150, 700), color: d.vencedor === "blue" ? C.blue : `${C.blue}88`, align: "left" });
	if (d.vencedor) {
		const cor = TEAM[d.vencedor].cor;
		pill(ctx, `VITÓRIA DO ${TEAM[d.vencedor].nome}`, W - 64, 74, { align: "right", font: body(20, 800), bg: cor, color: "#fff", h: 42, padX: 20 });
	}

	const top = 210;
	const gap = 36;
	const colW = (W - 128 - gap) / 2;
	for (const [i, team] of ["red", "blue"].entries()) {
		const x = 64 + i * (colW + gap);
		const list = d[team];
		const cor = TEAM[team].cor;
		const venceu = d.vencedor === team;
		fillRR(ctx, x, top, colW, 54, 14, `${cor}${venceu ? "" : "55"}`);
		text(ctx, TEAM[team].nome, x + 20, top + 39, { font: title(40, 700), color: "#fff", spacing: 1 });
		const cols = d.manual
			? [["PONTOS", colW - 30, "right"]]
			: [
					["K", colW - 360, "center"],
					["D", colW - 300, "center"],
					["A", colW - 240, "center"],
					["ACS", colW - 150, "center"],
					["PONTOS", colW - 30, "right"],
				];
		for (const [label, cxx, al] of cols) text(ctx, label, x + cxx, top + 35, { font: body(14, 800), color: "rgba(255,255,255,0.85)", align: al, spacing: 1 });

		const rowH = Math.min(104, (900 - 60 - top - 66 - (list.length - 1) * 10) / Math.max(1, list.length));
		list.forEach((p, j) => {
			const y = top + 66 + j * (rowH + 10);
			fillRR(ctx, x, y, colW, rowH, 14, "rgba(17,24,33,0.88)");
			const banner = imgs.get(p.card);
			if (banner) bannerBackdrop(ctx, banner, x, y, colW, rowH, 14, { strength: 1.05 });
			if (p.mvp) fillRR(ctx, x, y, colW, rowH, 14, "rgba(245,196,81,0.10)");
			fillRR(ctx, x, y, colW, rowH, 14, null, p.mvp ? `${C.gold}AA` : banner ? `${cor}55` : C.border, p.mvp ? 2 : 1.5);
			const s = rowH - 24;
			const icon = imgs.get(p.agentIcon) ?? imgs.get(p.avatar);
			if (icon) {
				ctx.save();
				K.rr(ctx, x + 12, y + 12, s, s, 12);
				ctx.clip();
				ctx.fillStyle = C.panel2;
				ctx.fillRect(x + 12, y + 12, s, s);
				ctx.drawImage(icon, x + 12, y + 12, s, s);
				ctx.restore();
			}
			const nx = x + 12 + s + 16;
			const nameMax = (d.manual ? colW - 200 : colW - 400) - nx + x;
			shadowed(ctx, () => {
				text(ctx, p.nome, nx, y + rowH / 2 - 2, { font: body(24, 800), color: "#fff", maxW: nameMax });
				text(ctx, p.riot ?? "", nx, y + rowH / 2 + 24, { font: body(16, 600), color: banner ? "rgba(236,242,248,0.8)" : C.muted, maxW: nameMax });
			});
			if (p.mvp) crown(ctx, x + 12 + s - 14, y + 4, 26);
			if (!d.manual) {
				shadowed(ctx, () => {
					text(ctx, String(p.k), x + colW - 360, y + rowH / 2 + 14, { font: title(44, 700), color: "#fff", align: "center" });
					text(ctx, String(p.d), x + colW - 300, y + rowH / 2 + 14, { font: title(44, 700), color: "#FF8A93", align: "center" });
					text(ctx, String(p.a), x + colW - 240, y + rowH / 2 + 14, { font: title(44, 700), color: "rgba(255,255,255,0.7)", align: "center" });
					text(ctx, String(p.acs), x + colW - 150, y + rowH / 2 + 14, { font: title(44, 700), color: "#fff", align: "center" });
				});
			}
			const delta = p.delta ?? 0;
			text(ctx, `${delta > 0 ? "+" : ""}${delta}`, x + colW - 30, y + rowH / 2 + 12, { font: title(44, 700), color: delta > 0 ? C.green : delta < 0 ? C.red : C.muted, align: "right" });
		});
	}
	return K.encode(canvas, d.formato);
}

async function renderEntrada(d) {
	if (L.entrada[d.estilo]) return L.entrada[d.estilo](d);
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	K.usarEstilo(ctx, d.estilo);
	const { p } = d;
	const cor = TEAM[d.team].cor;
	const imgs = await K.preload([p.avatar, p.tierIcon, p.card, p.cardLarge]);
	const large = imgs.get(p.cardLarge);
	const wide = imgs.get(p.card);

	K.background(ctx, { left: cor, right: null });
	ctx.save();
	K.rr(ctx, 10, 10, W - 20, H - 20, 26);
	ctx.clip();
	if (large ?? wide) {
		K.blurCover(ctx, large ?? wide, 0, 0, W, H);
		ctx.fillStyle = "rgba(8,11,15,0.78)";
		ctx.fillRect(0, 0, W, H);
	}
	const glow = ctx.createRadialGradient(0, H * 0.5, 10, 0, H * 0.5, 900);
	glow.addColorStop(0, `${cor}40`);
	glow.addColorStop(1, "transparent");
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, W, H);
	ctx.fillStyle = `${cor}1F`;
	ctx.beginPath();
	ctx.moveTo(W * 0.78, 0);
	ctx.lineTo(W, 0);
	ctx.lineTo(W, H);
	ctx.lineTo(W * 0.62, H);
	ctx.closePath();
	ctx.fill();
	ctx.restore();
	K.frame(ctx);

	const cw = 320;
	const ch = 764;
	const cx = 70;
	const cy = 68;
	ctx.save();
	ctx.shadowColor = `${cor}88`;
	ctx.shadowBlur = 44;
	fillRR(ctx, cx, cy, cw, ch, 22, C.panel2);
	ctx.restore();
	if (large) {
		ctx.save();
		K.rr(ctx, cx, cy, cw, ch, 22);
		ctx.clip();
		K.cover(ctx, large, cx, cy, cw, ch);
		ctx.restore();
	} else {
		circleImage(ctx, imgs.get(p.avatar), cx + cw / 2, cy + ch / 2, 110, cor, 4);
	}
	fillRR(ctx, cx, cy, cw, ch, 22, null, cor, 3);

	const x0 = 460;
	const wR = W - 70 - x0;
	text(ctx, "VOCÊ ENTROU NA FILA", x0 + 4, 128, { font: body(22, 800), color: C.muted, spacing: 6 });
	text(ctx, TEAM[d.team].nome, x0, 262, { font: title(168, 700), color: cor, maxW: wR, spacing: 2 });
	if (d.capitao) {
		pill(ctx, "       VOCÊ É O CAPITÃO", x0 + 4, 290, { font: body(18, 800), bg: C.gold, color: "#1b1405", h: 40, padX: 18 });
		crown(ctx, x0 + 22, 299, 22, "#1b1405");
	}

	const py = 360;
	const ph = 200;
	fillRR(ctx, x0, py, wR, ph, 22, "rgba(17,24,33,0.9)");
	if (wide) bannerBackdrop(ctx, wide, x0, py, wR, ph, 22, { strength: 0.9 });
	ctx.save();
	K.rr(ctx, x0, py, wR, ph, 22);
	ctx.clip();
	ctx.fillStyle = cor;
	ctx.fillRect(x0, py, 8, ph);
	ctx.restore();
	fillRR(ctx, x0, py, wR, ph, 22, null, `${cor}88`, 2);
	circleImage(ctx, imgs.get(p.avatar), x0 + 110, py + ph / 2, 68, cor, 4);
	shadowed(
		ctx,
		() => {
			text(ctx, p.nome.toUpperCase(), x0 + 204, py + ph / 2 + 2, { font: title(78, 700), color: "#fff", maxW: wR - 560, spacing: 1 });
			text(ctx, p.riot ?? "", x0 + 206, py + ph / 2 + 44, { font: body(24, 600), color: "rgba(236,242,248,0.8)", maxW: wR - 560 });
		},
		14
	);
	const ri = imgs.get(p.tierIcon);
	if (ri) ctx.drawImage(ri, x0 + wR - 330, py + 30, 118, 118);
	shadowed(ctx, () => text(ctx, p.tierNome, x0 + wR - 271, py + 176, { font: body(16, 800), color: C.muted, align: "center", spacing: 1 }));
	shadowed(ctx, () => {
		text(ctx, String(p.elo), x0 + wR - 36, py + 120, { font: title(96, 700), color: "#fff", align: "right" });
		text(ctx, "PONTOS", x0 + wR - 38, py + 160, { font: body(15, 800), color: C.muted, align: "right", spacing: 3 });
	});

	const boxes = [
		["SUA VAGA", `${d.vaga}/${d.tamanho}`, cor],
		["NA FILA", `${d.naFila}/${d.total}`, d.naFila === d.total ? C.green : "#fff"],
		["PRÓXIMO MIX", `#${d.proximoMix}`, "#fff"],
	];
	const gap = 20;
	const bw = (wR - gap * 2) / 3;
	boxes.forEach(([label, value, color], i) => {
		const bx = x0 + i * (bw + gap);
		fillRR(ctx, bx, 600, bw, 170, 20, "rgba(17,24,33,0.85)", C.border);
		text(ctx, label, bx + bw / 2, 644, { font: body(15, 800), color: C.muted, align: "center", spacing: 3 });
		text(ctx, value, bx + bw / 2, 738, { font: title(92, 700), color, align: "center" });
	});
	text(ctx, `${d.servidor} · quando a fila encher, o capitão inicia o mix`, x0 + 4, 822, { font: body(20, 600), color: C.dim, maxW: wR });
	return K.encode(canvas, d.formato);
}

module.exports = { renderQueue, renderVeto, renderMatch, renderResult, renderEntrada };
