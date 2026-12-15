const mix = require("../canvas/mix");
const cards = require("../canvas/cards");
const { tierName, tierIcon, agentIcon } = require("./assets");
const perfil = require("./perfil");
const { serializePlayer } = require("./players");

const SERVIDOR = "Brunno Bots";
const NOMES = ["brunno", "sova main", "reyna diff", "omen", "killjoy", "jett", "viper", "neon", "clove", "fade"];
const AGENTES = ["add6443a-41bd-e414-f6ad-e58d267f4e95", "320b2a48-4d9b-a075-30f1-1f93a9b638fa", "8e253930-4c05-31dd-1b6c-968525494517", "569fdd95-4d10-43ab-ca70-79becc718b46", "117ed9e3-49f3-6512-3ccf-0cada7e3823b"];
const MAPAS = ["Ascent", "Bind", "Haven", "Lotus", "Split", "Sunset", "Pearl"];
const TIPOS = ["fila", "entrada", "veto", "partida", "resultado", "ranking", "perfil"];

async function cardsMock(vip) {
	const { getPadrao } = require("./config");
	const padrao = (await getPadrao().catch(() => null))?.cardPadrao?.uuid ?? "9fb348bc-41a0-91ad-8a3e-818035c4e561";
	const list = vip ? await perfil.getCards().catch(() => []) : [];
	return NOMES.map((_, i) => perfil.cardDoJogador(vip && list.length && i % 2 === 0 ? { vip: true, card: list[(i * 97 + 31) % list.length], padrao } : { vip: false, padrao }));
}

function slots(cs) {
	return NOMES.map((nome, i) => {
		const tier = 24 - i * 2;
		return {
			id: `mock${i}`,
			nome,
			avatar: `https://cdn.discordapp.com/embed/avatars/${i % 6}.png`,
			riot: `${nome.replace(/\s/g, "")}#BB${i}`,
			tier,
			tierNome: tierName(tier),
			tierIcon: tierIcon(tier, "large"),
			elo: 1340 - i * 37,
			card: cs[i]?.wide ?? null,
			cardLarge: cs[i]?.large ?? null,
		};
	});
}

function jogadorMock(i, cs) {
	const elo = 1340 - i * 37;
	const p = serializePlayer({
		userId: `mock${i}`,
		username: NOMES[i],
		avatar: `https://cdn.discordapp.com/embed/avatars/${i % 6}.png`,
		elo,
		eloPico: elo + 40,
		partidas: 20 - i,
		vitorias: 13 - i,
		derrotas: 7,
		sequencia: i === 0 ? 4 : -1,
		kills: 320 - i * 10,
		deaths: 250,
		assists: 90,
		score: (5600 * (20 - i)) / 1.1,
		rounds: 21 * (20 - i),
		headshots: 300,
		bodyshots: 600,
		legshots: 80,
		dano: 3000 * (20 - i),
		mvps: 6 - Math.min(i, 6),
		riot: { puuid: `p${i}`, nome: NOMES[i].replace(/\s/g, ""), tag: `BB${i}`, regiao: "br", nivel: 210 - i * 9, cardId: null, rank: { tier: 24 - i * 2, tierNome: tierName(24 - i * 2), rr: 61 } },
	});
	return { ...p, posicao: i + 1, _card: cs[i] };
}

async function render(tipo, { estilo = "classico", vip = true, layout = "classico", accent = "#FF4655", servidor = SERVIDOR, formato = "png" } = {}) {
	const SERVIDOR_ = servidor || SERVIDOR;
	const cs = await cardsMock(vip);
	const s = slots(cs);
	const red = [0, 3, 4, 6, 9].map((i, j) => ({ ...s[i], capitao: j === 0 }));
	const blue = [1, 2, 5, 7, 8].map((i, j) => ({ ...s[i], capitao: j === 0 }));
	const soma = (l) => l.reduce((a, p) => a + p.elo + p.tier * 20, 0);

	switch (tipo) {
		case "fila":
			return mix.renderQueue({ formato, estilo, servidor: SERVIDOR_, temporada: "Temporada 1", tamanho: 5, proximoMix: 7, red: red.slice(0, 4), blue: blue.slice(0, 3), forcaRed: soma(red.slice(0, 4)), forcaBlue: soma(blue.slice(0, 3)), mapas: MAPAS, accent });
		case "entrada":
			return mix.renderEntrada({ formato, estilo, p: { ...s[0] }, team: "red", vaga: 1, tamanho: 5, naFila: 1, total: 10, capitao: true, servidor: SERVIDOR_, proximoMix: 7 });
		case "veto":
			return mix.renderVeto({ formato, estilo, numero: 7, modo: "capitaes", vez: "blue", capitaoVez: blue[0].nome, ladoRed: "ataque", mapas: MAPAS.map((nome, i) => ({ nome, status: i < 3 ? "banido" : "livre", time: i % 2 ? "red" : "blue" })) });
		case "partida":
			return mix.renderMatch({ formato, estilo, numero: 7, mapa: "Ascent", status: "EM JOGO", red, blue, ladoRed: "ataque", forcaRed: soma(red), forcaBlue: soma(blue) });
		case "resultado": {
			const st = (p, j, win) => ({ nome: p.nome, riot: p.riot, avatar: p.avatar, card: p.card, cardLarge: p.cardLarge, agentIcon: agentIcon(AGENTES[j]), k: 24 - j * 3, d: 12 + j, a: 5 + j, acs: 286 - j * 25, delta: win ? 30 - j * 3 : -(18 + j * 3), mvp: win && j === 0 });
			return mix.renderResult({ formato, estilo, numero: 7, mapa: "Ascent", placar: { red: 13, blue: 8 }, vencedor: "red", duracaoMin: 35, red: red.map((p, j) => st(p, j, true)), blue: blue.map((p, j) => st(p, j, false)) });
		}
		case "ranking": {
			const rows = NOMES.map((_, i) => jogadorMock(i, cs));
			const c = new Map();
			const b = new Map();
			for (const r of rows) {
				if (!r._card) continue;
				c.set(r.userId, r._card.large);
				b.set(r.userId, r._card.wide);
			}
			return cards.renderRanking({ formato, estilo, rows, titulo: "Ranking por ELO", subtitulo: `${SERVIDOR_} · Temporada 1`, accent, metric: "elo", metricLabel: "ELO", cards: c, banners: b });
		}
		case "perfil": {
			const p = jogadorMock(0, cs);
			return cards.renderPerfil({ formato,
				p,
				avatarUrl: p.avatar,
				displayName: p.username,
				accent,
				posicao: 1,
				temporada: "Temporada 1",
				agentes: [
					{ nome: "Jett", icone: agentIcon(AGENTES[0]), partidas: 9, winrate: 67 },
					{ nome: "Sova", icone: agentIcon(AGENTES[1]), partidas: 6, winrate: 50 },
					{ nome: "Omen", icone: agentIcon(AGENTES[2]), partidas: 3, winrate: 33 },
				],
				estilo: layout,
				visual: estilo,
				card: p._card ?? null,
			});
		}
		default:
			return null;
	}
}

module.exports = { render, TIPOS, SERVIDOR };
