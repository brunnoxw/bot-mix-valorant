const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

function computeEloDeltas({ teams, k, pesoAcs, acsMin = 0.6, acsMax = 1.4, pesoPlacar = false }) {
	const deltas = new Map();
	if (teams.length !== 2) return deltas;
	const [a, b] = teams;
	if (a.won === b.won) {
		for (const t of teams) for (const p of t.players) deltas.set(p.key, 0);
		return deltas;
	}

	const eloA = avg(a.players.map((p) => p.elo));
	const eloB = avg(b.players.map((p) => p.elo));
	const expectedA = 1 / (1 + 10 ** ((eloB - eloA) / 400));
	const winner = a.won ? a : b;
	const loser = a.won ? b : a;
	const expectedWinner = a.won ? expectedA : 1 - expectedA;
	let base = 2 * k * (1 - expectedWinner);
	base *= fatorPlacar(pesoPlacar, a.rounds, b.rounds);
	base = Math.max(1, base);

	const distribute = (team, sign) => {
		const acsAvg = avg(team.players.map((p) => p.acs || 0)) || 1;
		const pesos = team.players.map((p) => (pesoAcs ? clamp((p.acs || acsAvg) / acsAvg, acsMin, acsMax) : 1));
		const fatores = sign > 0 ? pesos : pesos.map((w) => 1 / w);
		const media = avg(fatores) || 1;
		const brutos = fatores.map((f) => base * (f / media));
		const inteiros = brutos.map(Math.floor);
		let sobra = Math.round(base) * team.players.length - inteiros.reduce((s, v) => s + v, 0);
		const ordem = brutos.map((v, i) => [v - inteiros[i], i]).sort((x, y) => y[0] - x[0]);
		for (let j = 0; sobra > 0 && ordem.length; j = (j + 1) % ordem.length, sobra--) inteiros[ordem[j][1]]++;
		for (let j = ordem.length - 1; sobra < 0 && ordem.length; j = (j - 1 + ordem.length) % ordem.length, sobra++) inteiros[ordem[j][1]]--;
		team.players.forEach((p, i) => {
			let delta = sign * inteiros[i];
			if (sign < 0 && p.elo + delta < 0) delta = -p.elo;
			deltas.set(p.key, delta);
		});
	};
	distribute(winner, +1);
	distribute(loser, -1);
	return deltas;
}

function fatorPlacar(ligado, ra, rb) {
	if (!ligado || !(ra + rb)) return 1;
	const diff = Math.abs((ra ?? 0) - (rb ?? 0));
	return 0.8 + 0.4 * Math.min(1, diff / 13);
}

module.exports = { computeEloDeltas, fatorPlacar };
