const { getEmoji } = require("../../../../utils/cache");

const COMUNS = [
	["servidor", "Nome do servidor", "Servidor A"],
	["temporada", "Nome da temporada atual", "Temporada 1"],
	["formato", "Formato do mix", "5v5"],
	["tamanho", "Jogadores por time", "5"],
	["total_jogadores", "Total de jogadores do mix", "10"],
	["regiao", "Região da HenrikDev", "BR"],
	["cor", "Cor do Valorant no servidor (hex)", "#FF4655"],
	["data", "Data de agora", "19/11/2026"],
	["hora", "Hora de agora", "21:30"],
	["imagem", "Imagem 16:9 gerada pelo bot (use numa galeria)", "attachment://imagem.png"],
];
const TIMES = [
	["red_lista", "Jogadores do Time A (menção · rank · pontos)", "<@1> · Imortal 1 · **1340** pts"],
	["blue_lista", "Jogadores do Time B", "<@2> · Diamante 3 · **1266** pts"],
	["red_capitao", "Capitão do Time A (menção)", "<@1>"],
	["blue_capitao", "Capitão do Time B (menção)", "<@2>"],
	["red_count", "Quantos no Time A", "3"],
	["blue_count", "Quantos no Time B", "4"],
	["red_pontos", "Média de pontos do Time A", "1254"],
	["blue_pontos", "Média de pontos do Time B", "1201"],
	["diferenca", "Diferença de força entre os times", "45"],
];
const MIX = [
	["mix_numero", "Número do mix", "13"],
	["todos_mencoes", "Menção de todos os jogadores", "<@1> <@2> …"],
	["red_mencoes", "Menções do Time A", "<@1> <@3>"],
	["blue_mencoes", "Menções do Time B", "<@2> <@4>"],
		["mapa", "Mapa escolhido", "Ascent"],
	["modo_mapa", "Como o mapa é escolhido", "Veto dos capitães"],
	["iniciado_em", "Quando o mix começou (relativo)", "<t:1795000000:R>"],
];

const DEFS = {
	fila: {
		nome: "Painel da fila",
		descricao: "Mensagem fixa no canal do mix, atualizada a cada entrada/saída.",
		imagem: "fila",
		acoes: {
			"mix:join": "Participar (entra no time com menos jogadores)",
			"mix:switch": "Trocar de time",
			"mix:leave": "Sair da fila",
			"mix:start": "Iniciar mix (habilita com os times cheios)",
			"mix:register": "Registrar conta Riot",
			"mix:profile": "Meu perfil",
			"mix:ranking": "Ranking",
			"mix:help": "Como funciona",
		},
		selects: { "mix:menu": "Menu “Mais opções” (conta, perfil, ranking, ajuda e ações da staff)" },
		placeholders: [
			...COMUNS,
			...TIMES,
			["jogadores", "Total na fila agora", "7"],
			["vagas", "Vagas restantes", "3"],
			["proximo_mix", "Número do próximo mix", "13"],
			["status_fila", "Aguardando jogadores / Pronto para iniciar", "Faltam 3 jogadores"],
			["mapas_pool", "Mapas ativos no pool", "Ascent, Bind, Haven…"],
		],
	},
	como_funciona: {
		nome: "Como funciona",
		descricao: "Guia enviado (só para quem clicou) pelo menu da fila.",
		imagem: null,
		acoes: { "mix:register": "Registrar conta Riot", "mix:profile": "Meu perfil", "mix:ranking": "Ranking" },
		selects: {},
		placeholders: [...COMUNS.filter(([k]) => k !== "imagem"), ["canal_fila", "Canal da fila (menção)", "#mix"]],
	},
	mix_lados: {
		nome: "Mix · escolha de lado",
		descricao: "(Antiga) escolha de lado. Os mixes novos começam direto no mapa.",
		imagem: "partida",
		acoes: { "mix:side_attack": "Atacar", "mix:side_defense": "Defender", "mix:side_random": "Sortear lado", "mix:cancel": "Cancelar mix (staff)" },
		selects: {},
		placeholders: [...COMUNS, ...TIMES, ...MIX],
	},
	mix_veto: {
		nome: "Mix · mapa",
		descricao: "Veto dos capitães (um de cada vez) ou votação de todos, conforme a configuração.",
		imagem: "veto",
		acoes: { "mix:vote_end": "Encerrar votação (staff)", "mix:cancel": "Cancelar mix (staff)" },
		selects: { "mix:veto": "Seleção do mapa (banir ou votar)" },
		placeholders: [
			...COMUNS,
			...TIMES,
			...MIX,
			["vez_time", "Time que bane agora", "Time B"],
			["vez_capitao", "Capitão que bane agora (menção)", "<@2>"],
			["instrucao", "Instrução pronta da etapa", "Vez de @capitão banir um mapa."],
			["mapas_restantes", "Mapas que sobraram", "Lotus, Pearl, Split"],
			["mapas_banidos", "Mapas banidos e por quem", "Ascent (Time A), Bind (Time B)"],
			["votos", "Votos registrados", "6/10"],
		],
	},
	mix_jogando: {
		nome: "Mix · em jogo",
		descricao: "Calls criadas e partida rolando. No fim, um capitão (ou a staff) clica em Finalizar.",
		imagem: "partida",
		acoes: { "mix:finish": "Finalizar (resultado automático)", "mix:cancel": "Cancelar mix (staff)" },
		selects: {},
		placeholders: [...COMUNS, ...TIMES, ...MIX, ["call_red", "Call do Time A (menção)", "#🅰️ Time A"], ["call_blue", "Call do Time B", "#🅱️ Time B"]],
	},
	mix_finalizar: {
		nome: "Mix · buscando resultado",
		descricao: "Depois de Finalizar: o bot procura a partida na Riot sozinho e, quando acha, aplica os pontos e posta o resultado.",
		imagem: "partida",
		acoes: {
			"mix:retry": "Buscar agora",
			"mix:back": "Voltar (ainda jogando)",
			"mix:win_red": "Vitória do Time A sem stats (staff)",
			"mix:win_blue": "Vitória do Time B sem stats (staff)",
			"mix:cancel": "Cancelar mix (staff)",
		},
		selects: {},
		placeholders: [
			...COMUNS,
			...TIMES,
			...MIX,
			["status_resultado", "Situação da busca (procurando / próxima tentativa / desistiu)", "⏳ A Riot ainda não publicou a partida…"],
			["tentativa", "Número da tentativa atual", "2"],
			["proxima_busca", "Quando tenta de novo (relativo)", "<t:0:R>"],
			["busca_ate", "Até que horas o bot procura sozinho", "<t:0:t>"],
		],
	},
	mix_encerrado: {
		nome: "Mix · resultado final",
		descricao: "Mensagem final (também enviada no canal de resultados).",
		imagem: "resultado",
		acoes: { "mix:profile": "Meu perfil", "mix:ranking": "Ranking" },
		selects: {},
		placeholders: [
			...COMUNS,
			...TIMES,
			...MIX,
			["vencedor", "Time vencedor", "Time A"],
			["perdedor", "Time perdedor", "Time B"],
			["placar", "Placar", "13 : 8"],
			["mvp", "MVP (menção)", "<@1>"],
			["mvp_acs", "ACS do MVP", "286"],
			["duracao", "Duração", "35 min"],
			["resumo_pontos", "Pontos ganhos/perdidos de cada um", "<@1> +30 · <@2> -18 …"],
			["aviso", "Aviso (ex.: alguém jogou no time diferente do mix); vazio se estiver tudo certo", "-# ⚠️ 1 jogador(es) jogaram no time diferente do mix."],
		],
	},
	mix_cancelado: {
		nome: "Mix · cancelado",
		descricao: "Quando a staff cancela um mix.",
		imagem: null,
		acoes: {},
		selects: {},
		placeholders: [...COMUNS.filter(([k]) => k !== "imagem"), ...MIX, ["cancelado_por", "Quem cancelou (menção)", "<@9>"]],
	},
};

const T = (content) => ({ type: 10, content });
const SEP = (spacing = 1) => ({ type: 14, divider: true, spacing });
const IMG = { type: 12, items: [{ media: { url: "{imagem}" } }] };
const BTN = (style, label, emoji, custom_id) => ({ type: 2, style, label, emoji, custom_id });
const ROW = (...components) => ({ type: 1, components });

const DEFAULTS = {
	fila: [
		{
			type: 17,
			accent_color: "{cor}",
			components: [
				T("## {emoji:mix} Mix · {servidor}\nClique em **Participar**: você entra no time com menos jogadores. O 1º de cada time vira {emoji:coroa} **capitão**."),
				IMG,
				T("-# {emoji:time_a} Time A **{red_count}/{tamanho}** · {red_pontos} pts   {emoji:time_b} Time B **{blue_count}/{tamanho}** · {blue_pontos} pts   ·   {status_fila}"),
				SEP(),
				ROW(
					BTN(3, "Participar", "{emoji:add}", "mix:join"),
					BTN(2, "Trocar de time", "{emoji:trocar}", "mix:switch"),
					BTN(2, "Sair", "{emoji:sair}", "mix:leave"),
					BTN(1, "Iniciar mix", "{emoji:iniciar}", "mix:start")
				),
				ROW({ type: 3, custom_id: "mix:menu", placeholder: "Mais opções: conta Riot, perfil, ranking, ajuda…" }),
			],
		},
	],
	como_funciona: [
		{
			type: 17,
			accent_color: "{cor}",
			components: [
				T("## {emoji:info} Como funciona o mix"),
				T(
					"**1. Vincule sua conta** — menu **Mais opções → Conta Riot** e informe `Nome#TAG`. Sem conta vinculada não dá para entrar.\n" +
						"**2. Participar** — você cai no time com menos jogadores ({formato}). O primeiro de cada time é o {emoji:coroa} capitão. **Trocar de time** move você se houver vaga.\n" +
						"**3. Iniciar** — com os times cheios, clique em **Iniciar mix**. A staff pode **balancear** os times pelos pontos e rank antes.\n" +
						"**4. Mapa** — sai por veto dos capitães, votação ou sorteio. No lobby, cada um entra no seu time (**Time A** ou **Time B**); a troca de lado no meio é automática do jogo.\n" +
						"**5. Jogar** — o bot cria uma call por time. Criem a personalizada no mapa sorteado.\n" +
						"**6. Finalizar** — no fim, um capitão clica em **Finalizar**: o bot acha a partida sozinho, aplica os pontos e posta o resultado. Só conta personalizada no modo **Padrão**, de 2v2 a 5v5."
				),
				SEP(),
				T("-# Quem carrega ganha mais pontos e quem vai pior perde mais (pontos divididos pelo ACS)."),
				ROW(BTN(2, "Conta Riot", "{emoji:conta}", "mix:register"), BTN(2, "Meu perfil", "{emoji:perfil}", "mix:profile"), BTN(2, "Ranking", "{emoji:trofeu}", "mix:ranking")),
			],
		},
	],
	mix_lados: [
		{
			type: 17,
			accent_color: "{cor}",
			components: [
				T("## {emoji:espada} Mix #{mix_numero} começou!\n{red_capitao}, capitão do **Time A**, escolha o lado inicial."),
				IMG,
				T("-# {todos_mencoes}"),
				ROW(
					BTN(4, "Atacar", "{emoji:ataque}", "mix:side_attack"),
					BTN(1, "Defender", "{emoji:defesa}", "mix:side_defense"),
					BTN(2, "Sortear", "{emoji:sortear}", "mix:side_random"),
					BTN(2, "Cancelar", "{emoji:cancelar}", "mix:cancel")
				),
			],
		},
	],
	mix_veto: [
		{
			type: 17,
			accent_color: "{cor}",
			components: [
				T("## {emoji:mapa} Mix #{mix_numero} · mapa\n{instrucao}"),
				IMG,
				ROW({ type: 3, custom_id: "mix:veto", placeholder: "Escolha um mapa" }),
				ROW(BTN(2, "Encerrar votação", "{emoji:relogio}", "mix:vote_end"), BTN(2, "Cancelar", "{emoji:cancelar}", "mix:cancel")),
			],
		},
	],
	mix_jogando: [
		{
			type: 17,
			accent_color: "{cor}",
			components: [
				T(
					"## {emoji:espada} Mix #{mix_numero} · {mapa}\n{emoji:time_a} **Time A** · {call_red}\n{emoji:time_b} **Time B** · {call_blue}"
				),
				IMG,
				T("-# Criem a personalizada no modo **Padrão** em **{mapa}**, cada um no seu time do lobby (**Time A** / **Time B**). No fim, **Finalizar**."),
				ROW(BTN(3, "Finalizar", "{emoji:finalizar}", "mix:finish"), BTN(2, "Cancelar", "{emoji:cancelar}", "mix:cancel")),
			],
		},
	],
	mix_finalizar: [
		{
			type: 17,
			accent_color: "{cor}",
			components: [
				T("## {emoji:trofeu} Mix #{mix_numero} · buscando resultado\n{status_resultado}"),
				IMG,
				ROW(BTN(1, "Buscar agora", "{emoji:buscar}", "mix:retry"), BTN(2, "Voltar (ainda jogando)", "{emoji:voltar}", "mix:back")),
				ROW(BTN(2, "Vitória Time A (sem stats)", "{emoji:time_a}", "mix:win_red"), BTN(2, "Vitória Time B (sem stats)", "{emoji:time_b}", "mix:win_blue")),
			],
		},
	],
	mix_encerrado: [
		{
			type: 17,
			accent_color: "{cor}",
			components: [
				T("## {emoji:trofeu} Mix #{mix_numero} · vitória do {vencedor}!\n**{placar}** em **{mapa}** · MVP {mvp} ({mvp_acs} ACS) · {duracao}"),
				IMG,
				T("-# {resumo_pontos}\n{aviso}"),
				ROW(BTN(2, "Meu perfil", "{emoji:perfil}", "mix:profile"), BTN(2, "Ranking", "{emoji:trofeu}", "mix:ranking")),
			],
		},
	],
	mix_cancelado: [
		{
			type: 17,
			accent_color: "#6B7280",
			components: [T("### {emoji:erro} Mix #{mix_numero} cancelado\n-# por {cancelado_por} · os pontos não foram alterados")],
		},
	],
};

const MAX_BYTES = 24_000;
const ALLOWED_TOP = new Set([17, 10, 12, 14, 1, 9]);
const ALLOWED_CHILD = new Set([10, 12, 14, 1, 9]);

function parseEmoji(v) {
	if (!v) return undefined;
	if (typeof v === "object") return v.id || v.name ? { id: v.id ?? undefined, name: v.name ?? undefined, animated: !!v.animated } : undefined;
	const s = String(v).trim();
	const m = s.match(/^<(a?):(\w{2,32}):(\d{17,20})>$/);
	if (m) return { id: m[3], name: m[2], animated: m[1] === "a" };
	if (!s || s === "❓") return undefined;
	return { name: s };
}

const hexToInt = (v) => {
	if (typeof v === "number") return v;
	const m = String(v ?? "").match(/^#?([0-9a-f]{6})$/i);
	return m ? Number.parseInt(m[1], 16) : null;
};

function fill(value, vars) {
	if (typeof value === "string") {
		return value
			.replace(/\$\{emoji\(['"]([\w-]{1,40})['"]\)\}/g, (_, n) => getEmoji(n, "❔"))
			.replace(/\{emoji:([\w-]{1,40})\}/g, (_, n) => getEmoji(n, "❔"))
			.replace(/\{([a-z0-9_]{1,40})\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
	}
	if (Array.isArray(value)) return value.map((v) => fill(v, vars));
	if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, vars)]));
	return value;
}

function sanitizeTemplate(key, json, defOverride) {
	const def = defOverride ?? DEFS[key];
	if (!def) throw new Error("Mensagem desconhecida.");
	if (!Array.isArray(json) || !json.length || json.length > 5) throw new Error("O template precisa ser uma lista com 1 a 5 componentes.");
	if (JSON.stringify(json).length > MAX_BYTES) throw new Error("Template grande demais.");
	let count = 0;
	let textLen = 0;
	const str = (v, max) => String(v ?? "").slice(0, max);

	const button = (b) => {
		const style = Number(b.style);
		if (![1, 2, 3, 4, 5].includes(style)) throw new Error("Estilo de botão inválido.");
		const out = { type: 2, style };
		if (b.label) out.label = str(b.label, 80);
		if (b.emoji) out.emoji = typeof b.emoji === "string" ? str(b.emoji, 80) : { id: b.emoji.id, name: b.emoji.name, animated: !!b.emoji.animated };
		if (style === 5) {
			if (!/^https:\/\/\S+$/.test(String(b.url ?? ""))) throw new Error("Botão de link precisa de uma URL https.");
			out.url = str(b.url, 512);
		} else {
			if (!def.acoes[b.custom_id]) throw new Error(`Ação "${b.custom_id}" não existe nesta mensagem.`);
			out.custom_id = b.custom_id;
		}
		if (!out.label && !out.emoji) throw new Error("Botão precisa de texto ou emoji.");
		return out;
	};

	const comp = (c, depth) => {
		if (++count > 40) throw new Error("Máximo de 40 componentes.");
		const type = Number(c?.type);
		if (!(depth === 0 ? ALLOWED_TOP : ALLOWED_CHILD).has(type)) throw new Error(`Componente tipo ${c?.type} não é permitido aqui.`);
		switch (type) {
			case 17: {
				const comps = (c.components ?? []).map((x) => comp(x, 1));
				if (!comps.length) throw new Error("O container está vazio.");
				return { type, accent_color: typeof c.accent_color === "string" ? str(c.accent_color, 20) : (c.accent_color ?? null), spoiler: !!c.spoiler, components: comps };
			}
			case 10: {
				const content = str(c.content, 4000);
				textLen += content.length;
				return { type, content: content || "​" };
			}
			case 14:
				return { type, divider: c.divider !== false, spacing: c.spacing === 2 ? 2 : 1 };
			case 12: {
				const items = (c.items ?? []).slice(0, 10).map((it) => ({
					media: { url: str(it.media?.url ?? it.url, 512) },
					...(it.description ? { description: str(it.description, 256) } : {}),
					...(it.spoiler ? { spoiler: true } : {}),
				}));
				if (!items.length) throw new Error("Galeria sem imagens.");
				return { type, items };
			}
			case 9: {
				const texts = (c.components ?? []).slice(0, 3).map((t) => {
					const content = str(t.content, 4000);
					textLen += content.length;
					return { type: 10, content: content || "​" };
				});
				if (!texts.length) throw new Error("Seção sem texto.");
				let accessory;
				if (c.accessory?.type === 11) accessory = { type: 11, media: { url: str(c.accessory.media?.url, 512) } };
				else if (c.accessory?.type === 2) accessory = button(c.accessory);
				else throw new Error("Seção precisa de miniatura ou botão.");
				return { type, components: texts, accessory };
			}
			case 1: {
				const items = c.components ?? [];
				if (items.length === 1 && Number(items[0]?.type) === 3) {
					const s = items[0];
					if (!def.selects[s.custom_id]) throw new Error(`Menu "${s.custom_id}" não existe nesta mensagem.`);
					return { type, components: [{ type: 3, custom_id: s.custom_id, placeholder: str(s.placeholder, 150) }] };
				}
				if (!items.length || items.length > 5) throw new Error("Linha de botões precisa de 1 a 5 botões.");
				return { type, components: items.map((b) => (Number(b?.type) === 2 ? button(b) : (() => { throw new Error("Linha mistura botões e menus."); })())) };
			}
			default:
				throw new Error("Componente inválido.");
		}
	};
	const out = json.map((c) => comp(c, 0));
	if (textLen > 4000) throw new Error("O texto total passa de 4000 caracteres.");
	return out;
}

function renderTemplate(key, cfg, vars, runtime = {}) {
	let tpl = DEFAULTS[key];
	const custom = cfg?.mensagens?.[key];
	if (custom) {
		try {
			tpl = sanitizeTemplate(key, custom);
		} catch {
			tpl = DEFAULTS[key];
		}
	}
	return renderComponents(tpl, vars, runtime);
}

function renderComponents(tpl, vars, { actions = {}, selects = {} } = {}) {
	let usesImage = false;
	const resolved = fill(tpl, vars);
	if (JSON.stringify(tpl).includes("{imagem}")) usesImage = true;

	const mapComp = (c) => {
		if (c.type === 17) {
			const components = c.components.map(mapComp).filter(Boolean);
			return components.length ? { ...c, accent_color: hexToInt(c.accent_color), components } : null;
		}
		if (c.type === 12) {
			const items = c.items.filter((it) => /^(https:\/\/|attachment:\/\/)/.test(it.media.url));
			return items.length ? { ...c, items } : null;
		}
		if (c.type === 9) {
			const acc = c.accessory;
			if (acc.type === 2) {
				const btn = mapButton(acc);
				if (!btn) return { type: 10, content: c.components.map((t) => t.content).join("\n") };
				return { ...c, accessory: btn };
			}
			if (!/^https:\/\//.test(acc.media.url)) return { type: 10, content: c.components.map((t) => t.content).join("\n") };
			return c;
		}
		if (c.type === 1) {
			if (c.components[0]?.type === 3) {
				const s = selects[c.components[0].custom_id];
				if (!s?.options?.length) return null;
				return {
					type: 1,
					components: [
						{
							type: 3,
							custom_id: s.customId,
							placeholder: s.placeholder ?? c.components[0].placeholder ?? undefined,
							options: s.options.slice(0, 25),
							disabled: !!s.disabled,
							min_values: 1,
							max_values: 1,
						},
					],
				};
			}
			const buttons = c.components.map(mapButton).filter(Boolean);
			return buttons.length ? { type: 1, components: buttons } : null;
		}
		return c;
	};
	const mapButton = (b) => {
		if (b.style === 5) return { ...b, emoji: parseEmoji(b.emoji) };
		const a = actions[b.custom_id];
		if (!a) return null;
		return { type: 2, style: b.style, label: b.label || undefined, emoji: parseEmoji(b.emoji), custom_id: a.customId, disabled: !!a.disabled };
	};
	const components = resolved.map(mapComp).filter(Boolean);
	return { components, usesImage };
}

function getCatalog() {
	return {
		mensagens: Object.fromEntries(
			Object.entries(DEFS).map(([k, d]) => [
				k,
				{
					nome: d.nome,
					descricao: d.descricao,
					imagem: d.imagem,
					acoes: d.acoes,
					selects: d.selects,
					placeholders: d.placeholders.map(([chave, descricao, exemplo]) => ({ chave, descricao, exemplo })),
					padrao: DEFAULTS[k],
				},
			])
		),
	};
}

module.exports = { DEFS, DEFAULTS, COMUNS, renderTemplate, renderComponents, sanitizeTemplate, getCatalog, fill, parseEmoji, hexToInt };
