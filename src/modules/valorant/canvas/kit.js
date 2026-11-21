const { createCanvas, loadImage } = require("@napi-rs/canvas");
const { body, title } = require("../../../utils/canvas/fonts");

const W = 1600;
const H = 900;

const C = {
	bg: "#0A0E13",
	panel: "#111821",
	panel2: "#151E29",
	border: "#202B38",
	text: "#ECF2F8",
	muted: "#8A97A6",
	dim: "#56626F",
	red: "#FF4655",
	blue: "#3DB2FF",
	gold: "#F5C451",
	green: "#2BD576",
};
const TEAM = { red: { cor: C.red, nome: "TIME A" }, blue: { cor: C.blue, nome: "TIME B" } };

const imgCache = new Map();
async function img(url) {
	if (!url) return null;
	const hit = imgCache.get(url);
	if (hit && hit.exp > Date.now()) return hit.img;
	try {
		let buf;
		if (url.startsWith("bg://")) {
			buf = await require("../services/perfil").lerFundo(url);
			if (!buf) return null;
		} else {
			const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
			if (!res.ok) return null;
			buf = Buffer.from(await res.arrayBuffer());
		}
		const image = await loadImage(buf);
		if (imgCache.size > 400) imgCache.delete(imgCache.keys().next().value);
		imgCache.set(url, { img: image, exp: Date.now() + 3600_000 });
		return image;
	} catch {
		return null;
	}
}
async function preload(urls) {
	const list = [...new Set(urls.filter(Boolean))];
	const imgs = await Promise.all(list.map(img));
	return new Map(list.map((u, i) => [u, imgs[i]]));
}

const ESTILOS = { classico: {}, esports: {}, vidro: {} };
const estiloDe = new WeakMap();
function usarEstilo(ctx, estilo) {
	estiloDe.set(ctx, ESTILOS[estilo] ? estilo : "classico");
	return estiloDe.get(ctx);
}
const estilo = (ctx) => estiloDe.get(ctx) ?? "classico";

function ehEscura(c) {
	if (typeof c !== "string") return false;
	let rgb;
	const hex = c.match(/^#([0-9a-f]{6})/i);
	if (hex) rgb = [0, 2, 4].map((i) => Number.parseInt(hex[1].slice(i, i + 2), 16));
	else {
		const n = c.match(/rgba?\(([^)]+)\)/);
		if (!n) return false;
		rgb = n[1].split(",").slice(0, 3).map(Number);
	}
	return Math.max(...rgb) < 70 && Math.max(...rgb) - Math.min(...rgb) < 40;
}

function rr(ctx, x, y, w, h, r) {
	ctx.beginPath();
	const e = estilo(ctx);
	const k = e === "esports" ? 0.25 : e === "vidro" ? 1.25 : 1;
	ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r * k, w / 2, h / 2)));
	ctx.closePath();
}
function fillRR(ctx, x, y, w, h, r, fill, stroke, lw = 1.5) {
	const e = estilo(ctx);
	rr(ctx, x, y, w, h, r);
	const painel = w > 60 && h > 30;
	if (fill) {
		if (e === "vidro" && ehEscura(fill)) ctx.fillStyle = "rgba(255,255,255,0.065)";
		else if (e === "esports" && ehEscura(fill)) ctx.fillStyle = "#12151C";
		else ctx.fillStyle = fill;
		ctx.fill();
	}
	if (stroke) {
		ctx.strokeStyle = e === "vidro" && ehEscura(stroke) ? "rgba(255,255,255,0.14)" : e === "esports" && ehEscura(stroke) ? "rgba(255,255,255,0.06)" : stroke;
		ctx.lineWidth = lw;
		ctx.stroke();
	} else if (e === "vidro" && painel && ehEscura(fill)) {
		ctx.strokeStyle = "rgba(255,255,255,0.12)";
		ctx.lineWidth = 1;
		ctx.stroke();
	}
}
function skewRect(ctx, x, y, w, h, skew = 16) {
	ctx.beginPath();
	ctx.moveTo(x + skew, y);
	ctx.lineTo(x + w, y);
	ctx.lineTo(x + w - skew, y + h);
	ctx.lineTo(x, y + h);
	ctx.closePath();
}
function fillSkew(ctx, x, y, w, h, fill, skew = 16) {
	skewRect(ctx, x, y, w, h, skew);
	ctx.fillStyle = fill;
	ctx.fill();
}
function glass(ctx, x, y, w, h, r = 28, { tint = "rgba(255,255,255,0.07)", border = "rgba(255,255,255,0.14)", shadow = true } = {}) {
	ctx.save();
	if (shadow) {
		ctx.shadowColor = "rgba(0,0,0,0.35)";
		ctx.shadowBlur = 40;
		ctx.shadowOffsetY = 12;
	}
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
	ctx.fillStyle = tint;
	ctx.fill();
	ctx.restore();
	ctx.save();
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
	ctx.clip();
	const g = ctx.createLinearGradient(0, y, 0, y + Math.min(h, 160));
	g.addColorStop(0, "rgba(255,255,255,0.08)");
	g.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = g;
	ctx.fillRect(x, y, w, Math.min(h, 160));
	ctx.restore();
	ctx.beginPath();
	ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
	ctx.strokeStyle = border;
	ctx.lineWidth = 1;
	ctx.stroke();
}
function cover(ctx, image, x, y, w, h) {
	const s = Math.max(w / image.width, h / image.height);
	const iw = image.width * s;
	const ih = image.height * s;
	ctx.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
function circleImage(ctx, image, cx, cy, r, ring, ringW = 3) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.closePath();
	ctx.fillStyle = C.panel2;
	ctx.fill();
	ctx.clip();
	if (image) ctx.drawImage(image, cx - r, cy - r, r * 2, r * 2);
	ctx.restore();
	if (ring) {
		ctx.beginPath();
		ctx.arc(cx, cy, r + ringW / 2 + 1, 0, Math.PI * 2);
		ctx.strokeStyle = ring;
		ctx.lineWidth = ringW;
		ctx.stroke();
	}
}
function dashedCircle(ctx, cx, cy, r, color) {
	ctx.save();
	ctx.setLineDash([6, 6]);
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.strokeStyle = color;
	ctx.lineWidth = 2;
	ctx.stroke();
	ctx.restore();
}

function crown(ctx, x, y, size, color = C.gold) {
	const s = size;
	ctx.save();
	ctx.translate(x, y);
	ctx.beginPath();
	ctx.moveTo(0, s * 0.8);
	ctx.lineTo(0, s * 0.25);
	ctx.lineTo(s * 0.28, s * 0.5);
	ctx.lineTo(s * 0.5, 0.05 * s);
	ctx.lineTo(s * 0.72, s * 0.5);
	ctx.lineTo(s, s * 0.25);
	ctx.lineTo(s, s * 0.8);
	ctx.closePath();
	ctx.fillStyle = color;
	ctx.fill();
	ctx.fillRect(0, s * 0.86, s, s * 0.14);
	ctx.restore();
}

function fit(ctx, text, maxW) {
	const t = String(text ?? "");
	if (ctx.measureText(t).width <= maxW) return t;
	let lo = 0;
	let hi = t.length;
	while (lo < hi) {
		const mid = Math.ceil((lo + hi) / 2);
		if (ctx.measureText(`${t.slice(0, mid)}…`).width <= maxW) lo = mid;
		else hi = mid - 1;
	}
	return `${t.slice(0, lo)}…`;
}
function text(ctx, str, x, y, { font, color = C.text, align = "left", maxW, baseline = "alphabetic", spacing } = {}) {
	if (font) ctx.font = font;
	ctx.fillStyle = color;
	ctx.textAlign = align;
	ctx.textBaseline = baseline;
	if (spacing != null) ctx.letterSpacing = `${spacing}px`;
	ctx.fillText(maxW ? fit(ctx, str, maxW) : String(str ?? ""), x, y);
	if (spacing != null) ctx.letterSpacing = "0px";
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
}
function pill(ctx, str, x, y, { font = body(18, 700), bg = "rgba(255,255,255,0.08)", color = C.text, h = 34, padX = 14, align = "left", border } = {}) {
	ctx.font = font;
	const w = ctx.measureText(str).width + padX * 2;
	const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
	fillRR(ctx, left, y, w, h, h / 2, bg, border);
	text(ctx, str, left + w / 2, y + h / 2 + 1, { font, color, align: "center", baseline: "middle" });
	return w;
}

function frame(ctx) {
	const e = estilo(ctx);
	if (e === "esports") {
		const g = ctx.createLinearGradient(0, 0, W, 0);
		g.addColorStop(0, C.red);
		g.addColorStop(0.5, "#ECE8E1");
		g.addColorStop(1, C.blue);
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, W, 6);
		ctx.fillRect(0, H - 6, W, 6);
	} else if (e === "vidro") {
		const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.75);
		v.addColorStop(0, "rgba(0,0,0,0)");
		v.addColorStop(1, "rgba(0,0,0,0.45)");
		ctx.fillStyle = v;
		ctx.fillRect(0, 0, W, H);
	} else {
		fillRR(ctx, 10, 10, W - 20, H - 20, 26, null, "rgba(255,255,255,0.06)", 2);
	}
}

function background(ctx, opts = {}) {
	const e = estilo(ctx);
	if (e === "esports") return backgroundEsports(ctx, opts);
	if (e === "vidro") return backgroundVidro(ctx, opts);
	return backgroundClassico(ctx, opts);
}

function backgroundEsports(ctx, { left = C.red, right = C.blue, accent } = {}) {
	ctx.fillStyle = "#0A0C10";
	ctx.fillRect(0, 0, W, H);
	const bloco = (cor, lado) => {
		if (!cor) return;
		const g = ctx.createLinearGradient(lado === "esq" ? 0 : W, 0, lado === "esq" ? W * 0.45 : W * 0.55, 0);
		g.addColorStop(0, `${cor}55`);
		g.addColorStop(1, `${cor}00`);
		ctx.fillStyle = g;
		ctx.beginPath();
		if (lado === "esq") {
			ctx.moveTo(0, 0);
			ctx.lineTo(W * 0.42, 0);
			ctx.lineTo(W * 0.3, H);
			ctx.lineTo(0, H);
		} else {
			ctx.moveTo(W * 0.7, 0);
			ctx.lineTo(W, 0);
			ctx.lineTo(W, H);
			ctx.lineTo(W * 0.58, H);
		}
		ctx.closePath();
		ctx.fill();
	};
	bloco(left ?? accent, "esq");
	bloco(right, "dir");
	ctx.save();
	ctx.globalAlpha = 0.05;
	ctx.fillStyle = "#fff";
	for (let x = -H; x < W; x += 120) {
		ctx.beginPath();
		ctx.moveTo(x, H);
		ctx.lineTo(x + 34, H);
		ctx.lineTo(x + 34 + H * 0.35, 0);
		ctx.lineTo(x + H * 0.35, 0);
		ctx.closePath();
		ctx.fill();
	}
	ctx.restore();
	frame(ctx);
}

function backgroundVidro(ctx, { left = C.red, right = C.blue, accent } = {}) {
	ctx.fillStyle = "#0B0F1A";
	ctx.fillRect(0, 0, W, H);
	const blob = (x, y, r, cor, a) => {
		const g = ctx.createRadialGradient(x, y, 0, x, y, r);
		g.addColorStop(0, `${cor}${a}`);
		g.addColorStop(1, `${cor}00`);
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, W, H);
	};
	blob(W * 0.12, H * 0.2, 760, left ?? accent ?? C.red, "66");
	blob(W * 0.9, H * 0.85, 820, right ?? "#7C5CFF", "5C");
	blob(W * 0.55, H * 0.05, 600, "#7C5CFF", "40");
	blob(W * 0.35, H * 1.05, 600, accent ?? "#22D3EE", "30");
	frame(ctx);
}

function backgroundClassico(ctx, { left = C.red, right = C.blue, accent } = {}) {
	ctx.fillStyle = C.bg;
	ctx.fillRect(0, 0, W, H);
	const glow = (x, y, r, color, a) => {
		const g = ctx.createRadialGradient(x, y, 10, x, y, r);
		g.addColorStop(0, `${color}${a}`);
		g.addColorStop(1, "transparent");
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, W, H);
	};
	if (left) glow(-80, H * 0.55, 760, left, "30");
	if (right) glow(W + 80, H * 0.55, 760, right, "30");
	if (accent) glow(W / 2, -120, 700, accent, "22");
	ctx.save();
	ctx.globalAlpha = 0.035;
	ctx.strokeStyle = "#ffffff";
	ctx.lineWidth = 2;
	for (let x = -H; x < W; x += 28) {
		ctx.beginPath();
		ctx.moveTo(x, H);
		ctx.lineTo(x + H, 0);
		ctx.stroke();
	}
	ctx.restore();
	fillRR(ctx, 10, 10, W - 20, H - 20, 26, null, "rgba(255,255,255,0.06)", 2);
}

async function mapBackground(ctx, splashUrl, { darken = 0.72 } = {}) {
	ctx.fillStyle = C.bg;
	ctx.fillRect(0, 0, W, H);
	const splash = await img(splashUrl);
	if (!splash) return background(ctx);
	const e = estilo(ctx);
	if (e === "vidro") {
		blurCover(ctx, splash, 0, 0, W, H, { scale: 0.04 });
		ctx.fillStyle = "rgba(11,15,26,0.55)";
		ctx.fillRect(0, 0, W, H);
		frame(ctx);
		return;
	}
	cover(ctx, splash, 0, 0, W, H);
	ctx.fillStyle = `rgba(8,11,15,${darken})`;
	ctx.fillRect(0, 0, W, H);
	const v = ctx.createLinearGradient(0, 0, 0, H);
	v.addColorStop(0, "rgba(8,11,15,0.2)");
	v.addColorStop(0.55, "rgba(8,11,15,0.65)");
	v.addColorStop(1, "rgba(8,11,15,0.96)");
	ctx.fillStyle = v;
	ctx.fillRect(0, 0, W, H);
	frame(ctx);
}

function blurCover(ctx, image, x, y, w, h, { scale = 0.05 } = {}) {
	if (!image) return;
	const sw = Math.max(6, Math.round(w * scale));
	const sh = Math.max(6, Math.round(h * scale));
	const small = createCanvas(sw, sh);
	const sctx = small.getContext("2d");
	sctx.imageSmoothingEnabled = true;
	sctx.imageSmoothingQuality = "high";
	cover(sctx, image, 0, 0, sw, sh);
	ctx.save();
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(small, x, y, w, h);
	ctx.restore();
}

function encode(canvas, formato) {
	if (formato === "jpeg") return canvas.encode("jpeg", 84);
	if (formato === "webp") return canvas.encode("webp", 82);
	return canvas.encode("png");
}

function italico(ctx, fn, x, y, k = -0.18) {
	ctx.save();
	ctx.translate(x, y);
	ctx.transform(1, 0, k, 1, 0, 0);
	fn();
	ctx.restore();
}

function header(ctx, titulo, subtitulo, accent = C.red, { x = 64, y = 118 } = {}) {
	const e = estilo(ctx);
	if (e === "esports") {
		italico(ctx, () => text(ctx, titulo, 0, 0, { font: title(112, 700), color: "#fff", spacing: 2 }), x, y);
		if (subtitulo) {
			ctx.font = body(17, 800);
			ctx.letterSpacing = "3px";
			const w = Math.min(ctx.measureText(subtitulo.toUpperCase()).width + 44, 1000);
			ctx.letterSpacing = "0px";
			fillSkew(ctx, x, y + 16, w, 34, accent, 12);
			text(ctx, subtitulo.toUpperCase(), x + 22, y + 39, { font: body(17, 800), color: "#fff", spacing: 3, maxW: 960 });
		}
		return;
	}
	if (e === "vidro") {
		text(ctx, titulo, x, y - 8, { font: body(72, 800), color: "#fff", spacing: -1 });
		if (subtitulo) text(ctx, subtitulo, x + 2, y + 34, { font: body(22, 500), color: "rgba(255,255,255,0.6)", maxW: 900 });
		return;
	}
	text(ctx, titulo, x, y, { font: title(104), color: C.text, spacing: 1 });
	ctx.font = title(104);
	const w = Math.min(ctx.measureText(titulo).width, 520);
	fillRR(ctx, x + 2, y + 10, Math.max(90, w * 0.32), 6, 3, accent);
	if (subtitulo) text(ctx, subtitulo, x + 2, y + 54, { font: body(24, 500), color: C.muted, maxW: 900 });
}

module.exports = { W, H, C, TEAM, ESTILOS, encode, usarEstilo, estilo, frame, img, preload, rr, fillRR, skewRect, fillSkew, glass, italico, cover, blurCover, circleImage, dashedCircle, crown, fit, text, pill, background, mapBackground, header, body, title };
