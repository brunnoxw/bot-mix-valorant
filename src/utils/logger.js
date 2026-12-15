const { env } = require("../config/env");

const C = {
	reset: "\x1b[0m",
	gray: "\x1b[90m",
	red: "\x1b[31m",
	green: "\x1b[32m",
	yellow: "\x1b[33m",
	magenta: "\x1b[35m",
	cyan: "\x1b[36m",
};

const stamp = () => new Date().toLocaleTimeString("pt-BR", { hour12: false });
const fmt = (color, icon, tag, args) => [
	`${C.gray}${stamp()}${C.reset} ${color}${icon} [${tag}]${C.reset}`,
	...args,
];

function createLogger(tag) {
	return {
		info: (...a) => console.log(...fmt(C.cyan, "•", tag, a)),
		ok: (...a) => console.log(...fmt(C.green, "✔", tag, a)),
		warn: (...a) => console.warn(...fmt(C.yellow, "▲", tag, a)),
		error: (...a) => console.error(...fmt(C.red, "✖", tag, a)),
		verbose: (...a) => {
			if (env.MODO_VERBOSE) console.log(...fmt(C.magenta, "…", tag, a));
		},
	};
}

const highlight = (t) => `${C.yellow}${t}${C.reset}`;

module.exports = { createLogger, highlight, colors: C };
