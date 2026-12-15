const { listModules, getModule } = require("../../modules");

const PERM_RE = /^([a-z0-9-]{1,32}):([a-z*]{1,16})$/;

function parsePermission(raw) {
	if (typeof raw !== "string") return null;
	const m = raw.trim().toLowerCase().match(PERM_RE);
	if (!m) return null;
	const mod = getModule(m[1]);
	if (!mod) return null;
	if (m[2] !== "*" && !mod.manifest.permissoes.some((p) => p.slug === m[2])) return null;
	return { modulo: m[1], perm: m[2] };
}

function normalizePermissions(input) {
	if (!Array.isArray(input)) return [];
	const byMod = new Map();
	for (const raw of input.slice(0, 200)) {
		const p = parsePermission(raw);
		if (!p) continue;
		if (!byMod.has(p.modulo)) byMod.set(p.modulo, new Set());
		byMod.get(p.modulo).add(p.perm);
	}
	const out = [];
	for (const [modulo, perms] of byMod) {
		const all = getModule(modulo).manifest.permissoes.map((p) => p.slug);
		if (perms.has("*") || all.every((s) => perms.has(s))) out.push(`${modulo}:*`);
		else {
			perms.add("view");
			for (const s of perms) out.push(`${modulo}:${s}`);
		}
	}
	return out.sort();
}

function expandPermissions(perms) {
	const set = new Set();
	for (const raw of perms ?? []) {
		const p = parsePermission(raw);
		if (!p) continue;
		const slugs = p.perm === "*" ? getModule(p.modulo).manifest.permissoes.map((x) => x.slug) : [p.perm, "view"];
		for (const s of slugs) set.add(`${p.modulo}:${s}`);
	}
	return set;
}

function allPermissions() {
	const set = new Set();
	for (const { manifest } of listModules()) for (const p of manifest.permissoes) set.add(`${manifest.slug}:${p.slug}`);
	return set;
}

function deniedMessage(modulo, perm) {
	const mod = getModule(modulo);
	const label = mod?.manifest.permissoes.find((p) => p.slug === perm)?.label ?? perm;
	return `Você não tem a permissão "${label}" em ${mod?.manifest.nome ?? modulo} neste servidor.`;
}

module.exports = { parsePermission, normalizePermissions, expandPermissions, allPermissions, deniedMessage };
