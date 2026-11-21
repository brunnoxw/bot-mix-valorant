const fs = require("node:fs");
const path = require("node:path");
const { GlobalFonts } = require("@napi-rs/canvas");
const { createLogger } = require("../logger");

const log = createLogger("CANVAS");
const FONTS_DIR = path.join(__dirname, "..", "..", "assets", "fonts");

const BUNDLED = [
	["@expo-google-fonts/inter", "Inter", ["400Regular", "500Medium", "600SemiBold", "700Bold", "800ExtraBold"]],
	["@expo-google-fonts/teko", "Teko", ["500Medium", "600SemiBold", "700Bold"]],
];

let registered = [];

function registerFonts() {
	registered = [];
	for (const [pkg, family, weights] of BUNDLED) {
		let dir;
		try {
			dir = path.dirname(require.resolve(`${pkg}/package.json`));
		} catch {
			continue;
		}
		for (const w of weights) {
			const file = path.join(dir, w, `${family}_${w}.ttf`);
			if (fs.existsSync(file) && GlobalFonts.registerFromPath(file, family)) registered.push(`${family} ${w}`);
		}
	}
	if (fs.existsSync(FONTS_DIR)) {
		for (const file of fs.readdirSync(FONTS_DIR)) {
			if (!/\.(ttf|otf)$/i.test(file)) continue;
			const family = path.basename(file, path.extname(file));
			if (GlobalFonts.registerFromPath(path.join(FONTS_DIR, file), family)) registered.push(family);
		}
	}
	if (registered.length) log.ok(`${registered.length} fontes registradas para o canvas.`);
	else log.warn("Nenhuma fonte registrada — o canvas vai usar as fontes do sistema.");
	return registered;
}

const has = (family) => registered.some((f) => f.startsWith(family));

const body = (size, weight = 500) => `${weight} ${size}px ${has("Inter") ? "Inter" : "sans-serif"}`;
const title = (size, weight = 700) => `${weight} ${size}px ${has("Teko") ? "Teko" : has("Inter") ? "Inter" : "sans-serif"}`;
const font = (size, weight = "") => body(size, weight === "bold" ? 700 : weight || 500);

module.exports = { registerFonts, body, title, font };
