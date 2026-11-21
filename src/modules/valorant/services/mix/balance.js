const forca = (p, pesoRank) => Math.round((p.elo ?? 1000) + (p.tier ?? 0) * pesoRank);

function* combinations(n, k, start = 0, acc = []) {
	if (acc.length === k) {
		yield acc;
		return;
	}
	for (let i = start; i <= n - (k - acc.length); i++) yield* combinations(n, k, i + 1, [...acc, i]);
}

function balanceTeams(players, { pesoRank = 20 } = {}) {
	const n = players.length;
	const sizeRed = Math.ceil(n / 2);
	const f = players.map((p) => forca(p, pesoRank));
	const total = f.reduce((a, b) => a + b, 0);

	let best = null;
	for (const idx of combinations(n, sizeRed)) {
		if (n % 2 === 0 && idx[0] !== 0) break;
		const set = new Set(idx);
		const fr = idx.reduce((a, i) => a + f[i], 0);
		const diff = Math.abs(fr - (total - fr));
		const trocas = players.reduce((a, p, i) => a + ((set.has(i) ? "red" : "blue") !== p.time ? 1 : 0), 0);
		if (!best || diff < best.diff || (diff === best.diff && trocas < best.trocas)) best = { idx: set, diff, fr, trocas };
	}
	if (!best) return { red: [], blue: [], forcaRed: 0, forcaBlue: 0, diferenca: 0 };

	const byForca = (a, b) => b.f - a.f;
	const red = players.map((p, i) => ({ id: p.id, f: f[i], i })).filter((x) => best.idx.has(x.i)).sort(byForca);
	const blue = players.map((p, i) => ({ id: p.id, f: f[i], i })).filter((x) => !best.idx.has(x.i)).sort(byForca);
	return {
		red: red.map((x) => x.id),
		blue: blue.map((x) => x.id),
		forcaRed: best.fr,
		forcaBlue: total - best.fr,
		diferenca: best.diff,
	};
}

function shuffleTeams(ids) {
	const a = [...ids];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	const half = Math.ceil(a.length / 2);
	return { red: a.slice(0, half), blue: a.slice(half) };
}

module.exports = { balanceTeams, shuffleTeams, forca };
