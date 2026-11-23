const { createCanvas } = require("@napi-rs/canvas");
const K = require("./kit");
const L = require("./layouts");
const { tierIcon } = require("../services/assets");

const { W, H, C, body, title, text, fillRR, circleImage, crown, pill } = K;
const MEDALHAS = ["#F5C451", "#C9D1D9", "#D08A4E"];

function cardBackdrop(ctx, cardImg, accent, darken = 0.8) {
	K.background(ctx, { left: accent, right: null });
	if (!cardImg) return;
	ctx.save();
	K.rr(ctx, 10, 10, W - 20, H - 20, 26);
	ctx.clip();
	K.blurCover(ctx, cardImg, 0, 0, W, H);
	ctx.fillStyle = `rgba(8,11,15,${darken})`;
	ctx.fillRect(0, 0, W, H);
	const g = ctx.createRadialGradient(-80, H * 0.55, 10, -80, H * 0.55, 900);
	g.addColorStop(0, `${accent}2E`);
	g.addColorStop(1, "transparent");
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, W, H);
	ctx.restore();
	K.frame(ctx);
}

function cardArt(ctx, image, x, y, w, h, { border = "rgba(255,255,255,0.14)", radius = 22, glow } = {}) {
	ctx.save();
	if (glow) {
		ctx.shadowColor = glow;
		ctx.shadowBlur = 40;
	}
	fillRR(ctx, x, y, w, h, radius, C.panel2);
	ctx.restore();
	if (image) {
		ctx.save();
		K.rr(ctx, x, y, w, h, radius);
		ctx.clip();
		K.cover(ctx, image, x, y, w, h);
		ctx.restore();
	}
	fillRR(ctx, x, y, w, h, radius, null, border, 2);
}

const statList = (p) => [
	["PARTIDAS", p.partidas, `${p.vitorias}V · ${p.derrotas}D`],
	["WINRATE", `${p.winrate}%`, p.sequencia >= 2 ? `${p.sequencia} vitórias seguidas` : ""],
	["K/D", Number(p.kd).toFixed(2), `${p.kills}/${p.deaths}/${p.assists}`],
	["ACS", p.acs, `ADR ${p.adr}`],
	["HS%", `${p.hs}%`, ""],
	["MVPs", p.mvps, ""],
];

function agentTile(ctx, a, ic, x, y, w, h) {
	fillRR(ctx, x, y, w, h, 20, "rgba(17,24,33,0.82)", C.border);
	const s = h - 28;
	if (ic) {
		ctx.save();
		K.rr(ctx, x + 14, y + 14, s, s, 14);
		ctx.clip();
		ctx.fillStyle = C.panel2;
		ctx.fillRect(x + 14, y + 14, s, s);
		ctx.drawImage(ic, x + 14, y + 14, s, s);
		ctx.restore();
	}
	text(ctx, a.nome.toUpperCase(), x + s + 32, y + h / 2 + 4, { font: title(Math.round(h * 0.36), 700), color: "#fff", maxW: w - s - 46 });
	const sub = w - s - 46 >= 220 ? `${a.partidas} partida(s) · ${a.winrate}% WR` : `${a.partidas}p · ${a.winrate}% WR`;
	text(ctx, sub, x + s + 34, y + h / 2 + 32, { font: body(17, 600), color: C.muted, maxW: w - s - 46 });
}

async function renderPerfil(d) {
	if (L.perfil?.[d.visual]) return L.perfil[d.visual](d);
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	K.usarEstilo(ctx, d.visual);
	const card = d.card ?? (d.p.riot?.cardId ? { large: d.p.riot.card?.replace("smallart", "largeart"), wide: d.p.riot.cardWide } : null);
	const rankIcon = d.p.riot ? tierIcon(d.p.riot.rank.tier, "large") : null;
	const agentes = (d.agentes ?? []).slice(0, 4);
	const imgs = await K.preload([d.avatarUrl, card?.large, card?.wide, rankIcon, ...agentes.map((a) => a.icone)]);
	const ctxData = { ...d, accent: d.accent ?? C.red, agentes, imgs, card, rankIcon };
	const draw = { vitrine: perfilVitrine, minimal: perfilMinimal }[d.estilo] ?? perfilClassico;
	draw(ctx, ctxData);
	return K.encode(canvas, d.formato);
}

function perfilClassico(ctx, { p, avatarUrl, displayName, accent, posicao, temporada, agentes, imgs, card, rankIcon }) {
	K.background(ctx, { left: accent, right: null });
	const banner = imgs.get(card?.wide) ?? imgs.get(card?.large);
	if (banner) {
		ctx.save();
		K.rr(ctx, 10, 10, W - 20, 380, 26);
		ctx.clip();
		ctx.globalAlpha = 0.5;
		K.cover(ctx, banner, 0, 0, W, 390);
		ctx.globalAlpha = 1;
		const g = ctx.createLinearGradient(0, 0, 0, 390);
		g.addColorStop(0, "rgba(10,14,19,0.15)");
		g.addColorStop(1, C.bg);
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, W, 390);
		ctx.restore();
	}

	circleImage(ctx, imgs.get(avatarUrl), 200, 290, 118, accent, 6);
	text(ctx, displayName.toUpperCase(), 360, 270, { font: title(96, 700), color: "#fff", maxW: 760, spacing: 1 });
	text(ctx, p.riot ? `${p.riot.nome}${p.riot.tag ? `#${p.riot.tag}` : ""} · nível ${p.riot.nivel}` : "Conta Riot não vinculada", 364, 312, { font: body(26, 600), color: C.muted, maxW: 760 });
	pill(ctx, `${posicao ? `#${posicao} NO RANKING · ` : ""}${temporada.toUpperCase()}`, 364, 338, { font: body(16, 800), bg: `${accent}26`, color: accent, border: `${accent}66`, h: 34 });

	const bx = W - 64 - 400;
	fillRR(ctx, bx, 120, 400, 300, 24, "rgba(17,24,33,0.85)", C.border);
	const ri = imgs.get(rankIcon);
	if (ri) ctx.drawImage(ri, bx + 24, 150, 150, 150);
	text(ctx, "RANK RIOT", bx + 200, 186, { font: body(15, 800), color: C.muted, spacing: 2 });
	text(ctx, p.riot?.rank.tierNome ?? "—", bx + 198, 240, { font: title(54, 700), color: "#fff", maxW: 186 });
	text(ctx, p.riot && p.riot.rank.tier >= 3 ? `${p.riot.rank.rr} RR` : "", bx + 200, 272, { font: body(20, 600), color: C.muted });
	fillRR(ctx, bx + 24, 320, 352, 2, 1, C.border);
	text(ctx, "PONTOS NO MIX", bx + 24, 360, { font: body(15, 800), color: C.muted, spacing: 2 });
	text(ctx, String(p.elo), bx + 376, 398, { font: title(72, 700), color: accent, align: "right" });
	text(ctx, `pico ${p.eloPico}`, bx + 24, 398, { font: body(18, 600), color: C.dim });

	const stats = statList(p);
	const gap = 18;
	const tw = (W - 128 - gap * (stats.length - 1)) / stats.length;
	stats.forEach(([label, value, sub], i) => {
		const x = 64 + i * (tw + gap);
		fillRR(ctx, x, 470, tw, 170, 20, C.panel, C.border);
		text(ctx, label, x + tw / 2, 512, { font: body(15, 800), color: C.muted, align: "center", spacing: 2 });
		text(ctx, String(value), x + tw / 2, 588, { font: title(72, 700), color: "#fff", align: "center" });
		if (sub) text(ctx, sub, x + tw / 2, 620, { font: body(16, 600), color: C.dim, align: "center", maxW: tw - 20 });
	});

	text(ctx, "AGENTES MAIS JOGADOS", 66, 700, { font: body(15, 800), color: C.muted, spacing: 2 });
	if (!agentes.length) text(ctx, "Nenhuma partida nesta temporada ainda.", 66, 760, { font: body(22, 500), color: C.dim });
	agentes.forEach((a, i) => agentTile(ctx, a, imgs.get(a.icone), 64 + i * 370, 720, 350, 120));
}

function perfilVitrine(ctx, { p, avatarUrl, displayName, accent, posicao, temporada, agentes, imgs, card, rankIcon }) {
	const large = imgs.get(card?.large);
	cardBackdrop(ctx, large ?? imgs.get(card?.wide), accent, 0.8);

	const cw = 330;
	const ch = 788;
	const cx = 56;
	const cy = 56;
	cardArt(ctx, large, cx, cy, cw, ch, { border: `${accent}AA`, glow: `${accent}55` });
	if (!large) text(ctx, "SEM CARD", cx + cw / 2, cy + ch / 2, { font: title(48, 700), color: C.dim, align: "center", baseline: "middle" });
	const g = ctx.createLinearGradient(0, cy + ch - 200, 0, cy + ch);
	g.addColorStop(0, "rgba(8,11,15,0)");
	g.addColorStop(1, "rgba(8,11,15,0.92)");
	ctx.save();
	K.rr(ctx, cx, cy, cw, ch, 22);
	ctx.clip();
	ctx.fillStyle = g;
	ctx.fillRect(cx, cy + ch - 200, cw, 200);
	ctx.restore();
	text(ctx, posicao ? `#${posicao}` : "—", cx + 28, cy + ch - 34, { font: title(96, 700), color: posicao && posicao <= 3 ? MEDALHAS[posicao - 1] : "#fff" });
	text(ctx, "NO RANKING", cx + cw - 26, cy + ch - 44, { font: body(15, 800), color: C.muted, align: "right", spacing: 2 });

	const x0 = 440;
	const wR = W - 64 - x0;
	circleImage(ctx, imgs.get(avatarUrl), x0 + 64, 136, 64, accent, 5);
	text(ctx, displayName.toUpperCase(), x0 + 150, 142, { font: title(88, 700), color: "#fff", maxW: wR - 160, spacing: 1 });
	text(ctx, p.riot ? `${p.riot.nome}${p.riot.tag ? `#${p.riot.tag}` : ""} · nível ${p.riot.nivel}` : "Conta Riot não vinculada", x0 + 152, 184, { font: body(24, 600), color: C.muted, maxW: wR - 160 });
	pill(ctx, temporada.toUpperCase(), x0 + 152, 204, { font: body(15, 800), bg: `${accent}26`, color: accent, border: `${accent}66`, h: 32 });

	const half = (wR - 20) / 2;
	fillRR(ctx, x0, 268, half, 200, 24, "rgba(17,24,33,0.85)", C.border);
	text(ctx, "PONTOS NO MIX", x0 + 28, 312, { font: body(15, 800), color: C.muted, spacing: 2 });
	text(ctx, String(p.elo), x0 + 26, 420, { font: title(118, 700), color: accent });
	text(ctx, `pico ${p.eloPico}`, x0 + half - 26, 420, { font: body(19, 600), color: C.dim, align: "right" });
	const rx = x0 + half + 20;
	fillRR(ctx, rx, 268, half, 200, 24, "rgba(17,24,33,0.85)", C.border);
	const ri = imgs.get(rankIcon);
	if (ri) ctx.drawImage(ri, rx + 22, 290, 156, 156);
	text(ctx, "RANK RIOT", rx + 196, 324, { font: body(15, 800), color: C.muted, spacing: 2 });
	text(ctx, p.riot?.rank.tierNome ?? "—", rx + 194, 388, { font: title(62, 700), color: "#fff", maxW: half - 214 });
	if (p.riot && p.riot.rank.tier >= 3) text(ctx, `${p.riot.rank.rr} RR`, rx + 196, 424, { font: body(20, 600), color: C.muted });

	const stats = statList(p);
	const gap = 14;
	const tw = (wR - gap * (stats.length - 1)) / stats.length;
	stats.forEach(([label, value, sub], i) => {
		const x = x0 + i * (tw + gap);
		fillRR(ctx, x, 494, tw, 150, 20, "rgba(17,24,33,0.82)", C.border);
		text(ctx, label, x + tw / 2, 532, { font: body(14, 800), color: C.muted, align: "center", spacing: 2 });
		text(ctx, String(value), x + tw / 2, 598, { font: title(60, 700), color: "#fff", align: "center", maxW: tw - 16 });
		if (sub) text(ctx, sub, x + tw / 2, 626, { font: body(14, 600), color: C.dim, align: "center", maxW: tw - 16 });
	});

	text(ctx, "AGENTES MAIS JOGADOS", x0 + 2, 690, { font: body(15, 800), color: C.muted, spacing: 2 });
	if (!agentes.length) text(ctx, "Nenhuma partida nesta temporada ainda.", x0 + 2, 750, { font: body(22, 500), color: C.dim });
	const aw = (wR - 14 * 3) / 4;
	agentes.forEach((a, i) => agentTile(ctx, a, imgs.get(a.icone), x0 + i * (aw + 14), 712, aw, 132));
}

function perfilMinimal(ctx, { p, avatarUrl, displayName, accent, posicao, temporada, imgs, card, rankIcon }) {
	cardBackdrop(ctx, imgs.get(card?.large) ?? imgs.get(card?.wide), accent, 0.86);
	const cx = W / 2;

	circleImage(ctx, imgs.get(avatarUrl), cx, 178, 96, accent, 6);
	text(ctx, displayName.toUpperCase(), cx, 376, { font: title(100, 700), color: "#fff", align: "center", maxW: 1100, spacing: 2 });
	text(ctx, `${p.riot ? `${p.riot.nome}${p.riot.tag ? `#${p.riot.tag}` : ""}` : "Conta Riot não vinculada"} · ${temporada}`, cx, 420, { font: body(24, 600), color: C.muted, align: "center", maxW: 1100 });

	text(ctx, "PONTOS NO MIX", cx, 486, { font: body(15, 800), color: C.muted, align: "center", spacing: 3 });
	text(ctx, String(p.elo), cx, 642, { font: title(180, 700), color: accent, align: "center" });

	const ri = imgs.get(rankIcon);
	if (ri) ctx.drawImage(ri, cx - 560, 488, 130, 130);
	text(ctx, p.riot?.rank.tierNome ?? "Sem rank", cx - 410, 560, { font: title(52, 700), color: "#fff", maxW: 200 });
	text(ctx, p.riot && p.riot.rank.tier >= 3 ? `${p.riot.rank.rr} RR` : "rank Riot", cx - 408, 594, { font: body(18, 600), color: C.muted });

	text(ctx, posicao ? `#${posicao}` : "—", cx + 560, 584, { font: title(110, 700), color: posicao && posicao <= 3 ? MEDALHAS[posicao - 1] : "#fff", align: "right" });
	text(ctx, "NO RANKING", cx + 556, 614, { font: body(15, 800), color: C.muted, align: "right", spacing: 2 });

	const items = [
		["WINRATE", `${p.winrate}%`],
		["K/D", Number(p.kd).toFixed(2)],
		["ACS", String(p.acs)],
		["PARTIDAS", String(p.partidas)],
	];
	const bw = 1200 / items.length;
	fillRR(ctx, cx - 600, 702, 1200, 140, 26, "rgba(17,24,33,0.7)", C.border);
	items.forEach(([label, value], i) => {
		const x = cx - 600 + i * bw;
		if (i > 0) fillRR(ctx, x, 730, 2, 84, 1, C.border);
		text(ctx, value, x + bw / 2, 788, { font: title(64, 700), color: "#fff", align: "center" });
		text(ctx, label, x + bw / 2, 820, { font: body(14, 800), color: C.muted, align: "center", spacing: 2 });
	});
}

const metricValue = (r, metric) =>
	({ elo: `${r.elo}`, kd: Number(r.kd).toFixed(2), acs: `${r.acs}`, winrate: `${r.winrate}%`, hs: `${r.hs}%`, vitorias: `${r.vitorias}`, mvps: `${r.mvps}`, partidas: `${r.partidas}`, rank: r.riot?.rank?.tierNome ?? "-" })[metric] ?? `${r.elo}`;

async function renderRanking(d) {
	if (L.ranking[d.estilo]) return L.ranking[d.estilo](d);
	const { rows, titulo, subtitulo, accent = C.red, metric = "elo", metricLabel = "ELO", cards = new Map(), banners = new Map() } = d;
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	K.usarEstilo(ctx, d.estilo);
	const top = rows.slice(0, 3);
	const resto = rows.slice(3, 10);
	const imgs = await K.preload([...rows.flatMap((r) => [r.avatar, r.riot?.rank?.icone]), ...top.map((r) => cards.get(r.userId)), ...resto.map((r) => banners.get(r.userId))]);
	K.background(ctx, { left: accent, right: null, accent });
	K.header(ctx, titulo.toUpperCase(), subtitulo, accent);

	if (!rows.length) {
		text(ctx, "Ninguém jogou ainda nesta temporada.", W / 2, 520, { font: title(56, 600), color: C.dim, align: "center" });
		return K.encode(canvas, d.formato);
	}

	const podX = 56;
	const podW = 880;
	const gap = 22;
	const cw = (podW - gap * 2) / 3;
	const order = [1, 0, 2];
	order.forEach((idx, slot) => {
		const r = top[idx];
		const x = podX + slot * (cw + gap);
		const first = idx === 0;
		const y = first ? 196 : 246;
		const h = first ? 650 : 600;
		const medal = MEDALHAS[idx];
		if (!r) {
			fillRR(ctx, x, y, cw, h, 24, "rgba(255,255,255,0.02)", "rgba(255,255,255,0.08)", 2);
			text(ctx, `#${idx + 1}`, x + cw / 2, y + h / 2, { font: title(90, 700), color: C.border, align: "center", baseline: "middle" });
			return;
		}
		const art = imgs.get(cards.get(r.userId));
		cardArt(ctx, art, x, y, cw, h, { border: medal, glow: first ? `${medal}66` : `${medal}33`, radius: 24 });
		if (!art) {
			ctx.save();
			K.rr(ctx, x, y, cw, h, 24);
			ctx.clip();
			const g = ctx.createLinearGradient(x, y, x, y + h);
			g.addColorStop(0, `${medal}40`);
			g.addColorStop(1, C.panel);
			ctx.fillStyle = g;
			ctx.fillRect(x, y, cw, h);
			ctx.restore();
		}
		ctx.save();
		K.rr(ctx, x, y, cw, h, 24);
		ctx.clip();
		const fade = ctx.createLinearGradient(0, y + h * 0.38, 0, y + h);
		fade.addColorStop(0, "rgba(8,11,15,0)");
		fade.addColorStop(0.45, "rgba(8,11,15,0.82)");
		fade.addColorStop(1, "rgba(8,11,15,0.97)");
		ctx.fillStyle = fade;
		ctx.fillRect(x, y, cw, h);
		const top0 = ctx.createLinearGradient(0, y, 0, y + 120);
		top0.addColorStop(0, "rgba(8,11,15,0.7)");
		top0.addColorStop(1, "rgba(8,11,15,0)");
		ctx.fillStyle = top0;
		ctx.fillRect(x, y, cw, 120);
		ctx.restore();

		text(ctx, `#${idx + 1}`, x + 22, y + 78, { font: title(first ? 92 : 80, 700), color: medal });
		if (first) crown(ctx, x + cw - 72, y + 22, 48, medal);
		const ri = imgs.get(r.riot?.rank?.icone);
		if (ri && !first) ctx.drawImage(ri, x + cw - 70, y + 20, 50, 50);

		const base = y + h;
		circleImage(ctx, imgs.get(r.avatar), x + cw / 2, base - 248, first ? 52 : 46, medal, 4);
		text(ctx, r.username ?? r.userId, x + cw / 2, base - 160, { font: body(first ? 30 : 27, 800), color: "#fff", align: "center", maxW: cw - 28 });
		text(ctx, r.riot ? `${r.riot.nome}${r.riot.tag ? `#${r.riot.tag}` : ""}` : "", x + cw / 2, base - 130, { font: body(16, 600), color: C.muted, align: "center", maxW: cw - 28 });
		text(ctx, metricValue(r, metric), x + cw / 2, base - 52, { font: title(first ? 96 : 84, 700), color: first ? accent : "#fff", align: "center", maxW: cw - 24 });
		text(ctx, `${metricLabel.toUpperCase()} · ${r.partidas} PARTIDAS · ${r.winrate}% WR`, x + cw / 2, base - 22, { font: body(13, 800), color: C.muted, align: "center", spacing: 1, maxW: cw - 24 });
	});

	const lx = podX + podW + 40;
	const lw = W - 56 - lx;
	if (!resto.length) {
		fillRR(ctx, lx, 196, lw, 650, 24, "rgba(255,255,255,0.02)", "rgba(255,255,255,0.06)", 2);
		text(ctx, "Do 4º lugar em diante", lx + lw / 2, 500, { font: body(22, 700), color: C.dim, align: "center" });
		text(ctx, "aparece aqui conforme mais gente joga.", lx + lw / 2, 532, { font: body(18, 500), color: C.dim, align: "center" });
		return K.encode(canvas, d.formato);
	}
	const rowH = 82;
	const rowGap = 12;
	resto.forEach((r, i) => {
		const y = 196 + i * (rowH + rowGap);
		fillRR(ctx, lx, y, lw, rowH, 18, C.panel);
		const banner = imgs.get(banners.get(r.userId));
		if (banner) {
			ctx.save();
			K.rr(ctx, lx, y, lw, rowH, 18);
			ctx.clip();
			K.cover(ctx, banner, lx, y, lw, rowH);
			const g = ctx.createLinearGradient(lx, 0, lx + lw, 0);
			g.addColorStop(0, "rgba(8,11,15,0.35)");
			g.addColorStop(0.5, "rgba(8,11,15,0.7)");
			g.addColorStop(1, "rgba(8,11,15,0.93)");
			ctx.fillStyle = g;
			ctx.fillRect(lx, y, lw, rowH);
			ctx.restore();
		}
		fillRR(ctx, lx, y, lw, rowH, 18, null, banner ? `${C.gold}66` : C.border, 1.5);
		text(ctx, String(i + 4), lx + 40, y + rowH / 2 + 2, { font: title(50, 700), color: C.dim, align: "center", baseline: "middle" });
		circleImage(ctx, imgs.get(r.avatar), lx + 108, y + rowH / 2, 28, null);
		text(ctx, r.username ?? r.userId, lx + 150, y + rowH / 2 - 4, { font: body(23, 700), color: "#fff", maxW: lw - 360 });
		text(ctx, `${r.partidas} partidas · ${r.winrate}% WR`, lx + 150, y + rowH / 2 + 22, { font: body(15, 500), color: C.muted, maxW: lw - 360 });
		const ri = imgs.get(r.riot?.rank?.icone);
		if (ri) ctx.drawImage(ri, lx + lw - 196, y + rowH / 2 - 24, 48, 48);
		text(ctx, metricValue(r, metric), lx + lw - 22, y + rowH / 2 + 18, { font: title(52, 700), color: "#fff", align: "right" });
	});
	return K.encode(canvas, d.formato);
}

module.exports = { renderPerfil, renderRanking };
