const http = require("node:http");
const https = require("node:https");
const dns = require("node:dns");
const net = require("node:net");

class ImagemError extends Error {}

const PADRAO = {
	maxBytes: 8 * 1024 * 1024,
	timeoutMs: 10_000,
	maxRedirects: 3,
	maxLado: 6000,
	maxPixels: 25_000_000,
	minLado: 32,
};
const TIPOS_OK = new Set(["image/png", "image/jpeg", "image/jpg", "image/pjpeg", "image/gif", "image/webp"]);

function ipv4Bloqueado(ip) {
	const p = ip.split(".").map(Number);
	if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
	const [a, b] = p;
	return (
		a === 0 ||
		a === 10 ||
		a === 127 ||
		(a === 100 && b >= 64 && b <= 127) ||
		(a === 169 && b === 254) ||
		(a === 172 && b >= 16 && b <= 31) ||
		(a === 192 && b === 0) ||
		(a === 192 && b === 88 && p[2] === 99) ||
		(a === 192 && b === 168) ||
		(a === 198 && (b === 18 || b === 19)) ||
		(a === 198 && b === 51 && p[2] === 100) ||
		(a === 203 && b === 0 && p[2] === 113) ||
		a >= 224
	);
}

function ipv6Bloqueado(ip) {
	const s = ip.toLowerCase().split("%")[0];
	if (s === "::" || s === "::1") return true;
	const v4 = s.match(/^::(?:ffff:(?:0:)?)?(\d+\.\d+\.\d+\.\d+)$/);
	if (v4) return ipv4Bloqueado(v4[1]);
	const hex = s.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
	if (hex) {
		const n = (Number.parseInt(hex[1], 16) << 16) | Number.parseInt(hex[2], 16);
		return ipv4Bloqueado([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."));
	}
	const primeiro = Number.parseInt(s.split(":")[0] || "0", 16);
	return (
		(primeiro & 0xfe00) === 0xfc00 ||
		(primeiro & 0xffc0) === 0xfe80 ||
		(primeiro & 0xffc0) === 0xfec0 ||
		(primeiro & 0xff00) === 0xff00 ||
		(primeiro === 0x2001 && Number.parseInt(s.split(":")[1] || "0", 16) === 0x0db8) ||
		primeiro === 0x0064 ||
		primeiro === 0x2002 ||
		primeiro === 0
	);
}

function ipBloqueado(ip) {
	const v = net.isIP(ip);
	if (v === 4) return ipv4Bloqueado(ip);
	if (v === 6) return ipv6Bloqueado(ip);
	return true;
}

function lookupSeguro(hostname, options, callback) {
	dns.lookup(hostname, { all: true, verbatim: true }, (err, addrs) => {
		if (err) return callback(new ImagemError("Não encontrei esse site (domínio inválido)."));
		if (!addrs?.length || addrs.some((a) => ipBloqueado(a.address))) {
			return callback(new ImagemError("Esse endereço aponta para uma rede interna e foi bloqueado."));
		}
		const escolhido = addrs.find((a) => !options.family || a.family === options.family) ?? addrs[0];
		if (options.all) return callback(null, [escolhido]);
		callback(null, escolhido.address, escolhido.family);
	});
}

function validarUrl(bruta) {
	let u;
	try {
		u = new URL(String(bruta ?? "").trim());
	} catch {
		throw new ImagemError("Isso não é uma URL válida.");
	}
	if (u.protocol !== "http:" && u.protocol !== "https:") throw new ImagemError("Use um link http(s) de imagem.");
	if (u.username || u.password) throw new ImagemError("Links com usuário/senha não são aceitos.");
	if (u.port && !["80", "443"].includes(u.port)) throw new ImagemError("Use um link de imagem comum (sem porta).");
	const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
	if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
		throw new ImagemError("Esse endereço aponta para uma rede interna e foi bloqueado.");
	}
	if (net.isIP(host) && ipBloqueado(host)) throw new ImagemError("Esse endereço aponta para uma rede interna e foi bloqueado.");
	if (u.href.length > 2048) throw new ImagemError("Link longo demais.");
	return u;
}

function tipoPorBytes(b) {
	if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
	if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
	const h6 = b.subarray(0, 6).toString("ascii");
	if (h6 === "GIF87a" || h6 === "GIF89a") return "gif";
	if (b.length >= 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
	return null;
}

function dimensoes(b, tipo) {
	try {
		if (tipo === "png") return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
		if (tipo === "gif") return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
		if (tipo === "webp") {
			const chunk = b.subarray(12, 16).toString("ascii");
			if (chunk === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
			if (chunk === "VP8L") {
				const bits = b.readUInt32LE(21);
				return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
			}
			if (chunk === "VP8X") return { w: (b.readUIntLE(24, 3) & 0xffffff) + 1, h: (b.readUIntLE(27, 3) & 0xffffff) + 1 };
			return null;
		}
		if (tipo === "jpeg") {
			let i = 2;
			while (i + 9 < b.length) {
				if (b[i] !== 0xff) {
					i++;
					continue;
				}
				const m = b[i + 1];
				if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff) {
					i += m === 0xff ? 1 : 2;
					continue;
				}
				const len = b.readUInt16BE(i + 2);
				if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
				i += 2 + len;
			}
			return null;
		}
	} catch {
		return null;
	}
	return null;
}


function pedir(u, o) {
	return new Promise((resolve, reject) => {
		const mod = u.protocol === "https:" ? https : http;
		const req = mod.request(
			u,
			{
				method: "GET",
				lookup: o._lookup ?? lookupSeguro,
				headers: {
					"User-Agent": "Mozilla/5.0 (compatible; DiscordBot-ImageFetch/1.0)",
					Accept: "image/png,image/jpeg,image/gif,image/webp;q=0.9,*/*;q=0.1",
					"Accept-Encoding": "identity",
				},
				timeout: o.timeoutMs,
				agent: false,
			},
			(res) => resolve(res)
		);
		req.on("timeout", () => req.destroy(new ImagemError("O site demorou demais para responder.")));
		req.on("error", (e) => reject(e instanceof ImagemError ? e : new ImagemError(`Não consegui baixar a imagem (${e.code ?? e.message}).`)));
		o.signal.addEventListener("abort", () => req.destroy(new ImagemError("O download demorou demais.")), { once: true });
		req.end();
	});
}

function lerCorpo(res, max) {
	return new Promise((resolve, reject) => {
		const partes = [];
		let total = 0;
		res.on("data", (c) => {
			total += c.length;
			if (total > max) {
				reject(new ImagemError(`A imagem passa de ${Math.round(max / 1024 / 1024)} MB.`));
				res.destroy();
				return;
			}
			partes.push(c);
		});
		res.on("end", () => resolve(Buffer.concat(partes)));
		res.on("error", (e) => reject(e instanceof ImagemError ? e : new ImagemError("A conexão caiu durante o download.")));
		res.on("aborted", () => reject(new ImagemError("A conexão caiu durante o download.")));
	});
}

async function baixarImagem(url, opcoes = {}) {
	const o = { ...PADRAO, ...opcoes };
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), o.timeoutMs);
	o.signal = ctrl.signal;
	try {
		let u = validarUrl(url);
		for (let salto = 0; ; salto++) {
			const res = await pedir(u, o);
			if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
				res.resume();
				if (salto >= o.maxRedirects) throw new ImagemError("O link redireciona vezes demais.");
				u = validarUrl(new URL(res.headers.location, u).href);
				continue;
			}
			if (res.statusCode !== 200) {
				res.resume();
				throw new ImagemError(`O site respondeu ${res.statusCode}. Confira se o link abre a imagem direto.`);
			}
			const ct = String(res.headers["content-type"] ?? "")
				.split(";")[0]
				.trim()
				.toLowerCase();
			if (!TIPOS_OK.has(ct)) {
				res.resume();
				throw new ImagemError(
					ct.startsWith("text/html") ? "Esse link abre uma página, não uma imagem. Use o link direto da imagem (clique com o botão direito → copiar endereço da imagem)." : "O link precisa ser de uma imagem PNG, JPG, GIF ou WEBP."
				);
			}
			const tamanho = Number(res.headers["content-length"]);
			if (tamanho && tamanho > o.maxBytes) {
				res.resume();
				throw new ImagemError(`A imagem passa de ${Math.round(o.maxBytes / 1024 / 1024)} MB.`);
			}
			const buffer = await lerCorpo(res, o.maxBytes);
			const tipo = tipoPorBytes(buffer);
			if (!tipo) throw new ImagemError("O arquivo não é uma imagem PNG, JPG, GIF ou WEBP válida.");
			const d = dimensoes(buffer, tipo);
			if (!d || !d.w || !d.h) throw new ImagemError("Não consegui ler o tamanho da imagem (arquivo corrompido?).");
			if (d.w < o.minLado || d.h < o.minLado) throw new ImagemError(`Imagem pequena demais (mínimo ${o.minLado}×${o.minLado}).`);
			if (d.w > o.maxLado || d.h > o.maxLado || d.w * d.h > o.maxPixels) throw new ImagemError(`Imagem grande demais (máximo ${o.maxLado}×${o.maxLado}).`);
			return { buffer, tipo, largura: d.w, altura: d.h, url: u.href };
		}
	} finally {
		clearTimeout(timer);
	}
}

module.exports = { baixarImagem, ImagemError, validarUrl, ipBloqueado, tipoPorBytes, dimensoes };
