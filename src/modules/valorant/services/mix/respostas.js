const { MessageFlags } = require("discord.js");
const T = require("./templates");

const EPH = MessageFlags.Ephemeral;
const V2 = MessageFlags.IsComponentsV2;

const SEMPRE = [
	["usuario", "Menção de quem recebeu a resposta", "<@1>"],
	["usuario_nome", "Nome de quem recebeu a resposta", "brunno"],
	["servidor", "Nome do servidor", "Servidor A"],
	["cor", "Cor do Valorant no servidor (hex)", "#FF4655"],
];

const IMG_V2 = (titulo) => [
	{ type: 17, accent_color: "{cor}", components: [...(titulo ? [{ type: 10, content: titulo }] : []), { type: 12, items: [{ media: { url: "{imagem}" } }] }] },
];

const RESPOSTAS = {
	entrou: {
		grupo: "Fila",
		label: "Entrou na fila",
		descricao: "Quem clica em Participar recebe esta resposta com o card de entrada.",
		padrao: "{emoji:sucesso} Você entrou no **{time}** com **{pontos}** pts ({rank}).{capitao}",
		vars: [
			["time", "Time em que entrou", "Time A"],
			["pontos", "Pontos do jogador", "1340"],
			["rank", "Rank da Riot", "Imortal 1"],
			["capitao", "Aviso de capitão (vazio se não for)", " Você é o 👑 **capitão**!"],
			["vaga", "Vaga no time", "1/5"],
			["na_fila", "Quantos na fila", "7/10"],
		],
		imagem: "entrada",
	},
	trocou: { grupo: "Fila", label: "Trocou de time", padrao: "{emoji:sucesso} Agora você está no **{time}**.", vars: [["time", "Novo time", "Time B"]] },
	saiu: { grupo: "Fila", label: "Saiu da fila", padrao: "{emoji:sucesso} Você saiu da fila.", vars: [] },
	fila_cheia: { grupo: "Fila", label: "Fila cheia", padrao: "{emoji:erro} A fila está cheia. Aguarde o próximo mix!", vars: [] },
	time_cheio: { grupo: "Fila", label: "Time cheio (trocar)", padrao: "{emoji:erro} O **{time}** está cheio.", vars: [["time", "Time cheio", "Time B"]] },
	fora_da_fila: { grupo: "Fila", label: "Não está na fila", padrao: "{emoji:erro} Você não está na fila.", vars: [] },
	ja_em_mix: { grupo: "Fila", label: "Já está num mix", padrao: "{emoji:erro} Você já está no **Mix #{mix_numero}**. Termine ele antes.", vars: [["mix_numero", "Mix em que está", "12"]] },
	times_incompletos: { grupo: "Fila", label: "Times incompletos", padrao: "{emoji:erro} Os dois times precisam estar cheios ({formato}).", vars: [["formato", "Formato", "5v5"]] },
	fila_limpa: { grupo: "Fila", label: "Fila limpa (staff)", padrao: "{emoji:sucesso} Fila limpa.", vars: [] },
	balanceado: {
		grupo: "Fila",
		label: "Times balanceados (staff)",
		padrao: "{emoji:balancear} Times balanceados! Diferença de força: **{diferenca}** ({forca_a} × {forca_b}).",
		vars: [
			["diferenca", "Diferença de força", "45"],
			["forca_a", "Força do Time A", "6420"],
			["forca_b", "Força do Time B", "6375"],
		],
	},
	poucos_para_balancear: { grupo: "Fila", label: "Poucos para balancear", padrao: "{emoji:erro} Precisa de pelo menos 2 jogadores para balancear.", vars: [] },
	tamanho_menu: { grupo: "Fila", label: "Menu de tamanho (staff)", padrao: "{emoji:config} Novo tamanho do mix:", vars: [], soTexto: true },
	tamanho_ok: {
		grupo: "Fila",
		label: "Tamanho alterado (staff)",
		padrao: "{emoji:sucesso} Mix agora é **{formato}**.{aviso}",
		vars: [
			["formato", "Novo formato", "4v4"],
			["aviso", "Aviso extra (modo teste)", ""],
		],
		soTexto: true,
	},
	painel_publicado: { grupo: "Fila", label: "Painel da fila publicado", padrao: "{emoji:sucesso} Painel da fila publicado em {canal}.", vars: [["canal", "Canal (menção)", "#mix"]] },
	canal_invalido: { grupo: "Fila", label: "Canal inválido para a fila", padrao: "{emoji:erro} Canal inválido para a fila.", vars: [] },

	mix_criado: {
		grupo: "Mix",
		label: "Mix criado",
		descricao: "Resposta de quem clicou em Iniciar mix.",
		padrao: "{emoji:sucesso} **Mix #{mix_numero}** criado em {canal}!",
		vars: [
			["mix_numero", "Número do mix", "13"],
			["canal", "Tópico/canal do mix (menção)", "#🎮 Mix #13"],
		],
	},
	voto: { grupo: "Mix", label: "Voto no mapa", padrao: "{emoji:voto} Seu voto foi para **{mapa}**.", vars: [["mapa", "Mapa votado", "Ascent"]] },
	votacao_acabou: { grupo: "Mix", label: "Votação encerrada", padrao: "{emoji:erro} Essa votação já acabou.", vars: [] },
	mapa_indisponivel: { grupo: "Mix", label: "Mapa indisponível", padrao: "{emoji:erro} Esse mapa não está mais disponível.", vars: [] },
	partida_cedo: {
		grupo: "Mix",
		label: "Finalizar cedo demais",
		padrao: "{emoji:relogio} A partida começou {inicio}. Uma personalizada não acaba tão rápido: clique em **Finalizar** quando ela terminar (liberado {liberado}).",
		vars: [
			["inicio", "Quando começou (relativo)", "<t:1795000000:R>"],
			["liberado", "Quando libera (relativo)", "<t:1795000600:R>"],
		],
	},
	mix_nao_encontrado: { grupo: "Mix", label: "Mix não encontrado", padrao: "{emoji:erro} Mix não encontrado.", vars: [] },
	mix_nao_em_jogo: { grupo: "Mix", label: "Mix não está em jogo", padrao: "{emoji:erro} O mix não está em jogo.", vars: [] },
	mix_terminou: { grupo: "Mix", label: "Mix já terminou", padrao: "{emoji:erro} Esse mix já terminou.", vars: [] },

	mix_sem_resultado: { grupo: "Resultado", label: "Não está aguardando resultado", padrao: "{emoji:erro} O mix não está aguardando resultado.", vars: [] },
	busca_cedo: {
		grupo: "Resultado",
		label: "Buscar agora (cedo demais)",
		padrao: "{emoji:carregando} Acabei de procurar. Tente de novo em {segundos}s (eu também continuo tentando sozinho).",
		vars: [["segundos", "Segundos para poder buscar de novo", "14"]],
	},
	busca_ocupada: { grupo: "Resultado", label: "Já está buscando", padrao: "{emoji:buscar} Já estou procurando agora mesmo.", vars: [] },

	sem_conta: { grupo: "Conta Riot", label: "Sem conta Riot", padrao: "{emoji:alerta} Vincule sua conta Riot primeiro (o formulário abriu).", vars: [] },
	conta_vinculada: {
		grupo: "Conta Riot",
		label: "Conta vinculada",
		padrao: "{emoji:sucesso} Conta **{riot}** vinculada! Rank: **{rank}**.",
		vars: [
			["riot", "Riot ID", "Jogador#BR1"],
			["rank", "Rank atual", "Ouro 2"],
		],
	},
	conta_desvinculada: { grupo: "Conta Riot", label: "Conta desvinculada", padrao: "{emoji:sucesso} Conta Riot desvinculada.", vars: [] },
	rank_atualizado: {
		grupo: "Conta Riot",
		label: "Rank atualizado",
		padrao: "{emoji:sucesso} Rank atualizado: **{rank}** ({rr} RR).",
		vars: [
			["rank", "Rank", "Platina 1"],
			["rr", "RR", "42"],
		],
	},

	perfil: {
		grupo: "Perfil e ranking",
		label: "Card de perfil",
		descricao: "/perfil valorant (no canal) e botão Meu perfil da fila (só para quem clicou).",
		padrao: IMG_V2(null),
		vars: [["jogador", "Nome do jogador do perfil", "brunno"]],
		imagem: "perfil",
	},
	perfil_riot: {
		grupo: "Perfil e ranking",
		label: "Card do histórico na Riot",
		descricao: "/perfil valorant ver: Riot e botão Histórico na Riot: rank, RR, últimas competitivas, agentes e atos.",
		padrao: IMG_V2(null),
		vars: [["jogador", "Nome do jogador do perfil", "brunno"]],
		imagem: "riot",
	},
	ranking: {
		grupo: "Perfil e ranking",
		label: "Card de ranking",
		descricao: "/ranking valorant (no canal) e botão Ranking da fila (só para quem clicou).",
		padrao: IMG_V2(null),
		vars: [["ordem", "Ordenado por", "ELO"]],
		imagem: "ranking",
	},
	estilo_ok: {
		grupo: "Perfil e ranking",
		label: "Estilo do perfil trocado",
		padrao: "{emoji:sucesso} Estilo do perfil: **{estilo}**. Mostre no canal com `/perfil valorant`; troque o fundo com `/background`.",
		vars: [["estilo", "Estilo escolhido", "Vitrine"]],
		imagem: "perfil",
	},
	background_ok: {
		grupo: "Perfil e ranking",
		label: "Background trocado",
		padrao: "{emoji:sucesso} Background trocado para **{card}**. Aparece no seu perfil e no pódio do ranking.",
		vars: [["card", "Card do jogo escolhido (ou \"Imagem personalizada\")", "Card Omen de VALORANT"]],
		imagem: "perfil",
	},
	background_removido: { grupo: "Perfil e ranking", label: "Background removido", padrao: "{emoji:sucesso} Pronto! Seu perfil volta a usar o card equipado na sua conta Riot.", vars: [] },
	background_vip: { grupo: "Perfil e ranking", label: "Background só para VIP", padrao: "{emoji:lock} O background é exclusivo para **VIPs**. Fale com a staff para virar VIP.", vars: [] },

	sem_cargo: { grupo: "Permissões", label: "Sem cargo de jogador", padrao: "{emoji:lock} Você precisa do cargo {cargo} para jogar.", vars: [["cargo", "Cargo exigido (menção)", "@Jogador"]] },
	sem_permissao: { grupo: "Permissões", label: "Sem permissão (staff)", padrao: "{emoji:lock} Só a staff do mix pode fazer isso.", vars: [] },
	nao_capitao: { grupo: "Permissões", label: "Não é o capitão", padrao: "{emoji:lock} Só {capitao} pode fazer isso agora.", vars: [["capitao", "Quem pode (menção)", "<@2>"]] },
	painel_sem_staff: { grupo: "Permissões", label: "Publicar painel sem ser staff", padrao: "{emoji:lock} Só a staff do mix pode publicar o painel.", vars: [] },

	erro_api: { grupo: "Erros", label: "Erro com detalhe", descricao: "HenrikDev fora, conta não encontrada, card inválido…", padrao: "{emoji:erro} {erro}", vars: [["erro", "Mensagem do erro", "Conta Riot não encontrada."]] },
	erro_generico: { grupo: "Erros", label: "Erro inesperado", padrao: "{emoji:erro} Algo deu errado. Tente de novo.", vars: [] },
};

const SEM_SISTEMA = { acoes: {}, selects: {} };

function normalizar(key, valor) {
	const def = RESPOSTAS[key];
	if (!def) throw new Error("Resposta desconhecida.");
	if (valor == null) return null;
	if (typeof valor === "string") {
		const t = valor.trim();
		if (t.length > 1800) throw new Error("Texto passa de 1800 caracteres.");
		return t || null;
	}
	if (valor?.tipo === "texto") return normalizar(key, valor.conteudo ?? "");
	if (valor?.tipo === "v2") {
		if (def.soTexto) throw new Error("Esta resposta só aceita texto simples.");
		return { tipo: "v2", componentes: T.sanitizeTemplate(key, valor.componentes, SEM_SISTEMA) };
	}
	throw new Error("Formato de resposta inválido.");
}

function modeloDe(key, cfg) {
	const def = RESPOSTAS[key];
	const custom = cfg?.textos?.[key];
	if (typeof custom === "string" && custom.trim()) return custom;
	if (custom?.tipo === "v2" && Array.isArray(custom.componentes)) {
		try {
			return T.sanitizeTemplate(key, custom.componentes, SEM_SISTEMA);
		} catch {
		}
	}
	return def?.padrao ?? "";
}

function montar(key, cfg, vars = {}, { arquivo, efemera = true, interaction, botoes = [] } = {}) {
	const user = interaction?.user;
	const base = {
		usuario: user ? `<@${user.id}>` : "",
		usuario_nome: interaction?.member?.displayName ?? user?.globalName ?? user?.username ?? "",
		servidor: interaction?.guild?.name ?? "",
		cor: cfg?.corEmbed ?? "#FF4655",
		...vars,
	};
	const modelo = modeloDe(key, cfg);
	if (Array.isArray(modelo)) {
		const v = { ...base, imagem: arquivo ? `attachment://${arquivo.name}` : "" };
		const { components, usesImage } = T.renderComponents(modelo, v, {});
		if (components.length) {
			return {
				components: [...components, ...botoes],
				files: usesImage && arquivo ? [arquivo] : [],
				flags: V2 | (efemera ? EPH : 0),
				allowedMentions: { parse: [] },
			};
		}
	}
	const texto = typeof modelo === "string" ? modelo : (typeof RESPOSTAS[key]?.padrao === "string" ? RESPOSTAS[key].padrao : "");
	return {
		content: T.fill(String(texto).slice(0, 1800), base) || "​",
		components: botoes,
		files: arquivo ? [arquivo] : [],
		flags: efemera ? EPH : 0,
		allowedMentions: { parse: [] },
	};
}

function textoSimples(key, vars = {}) {
	const p = RESPOSTAS[key]?.padrao;
	if (typeof p !== "string") return RESPOSTAS[key]?.label ?? key;
	return p
		.replace(/\{emoji:[\w-]+\}\s*/g, "")
		.replace(/\{([a-z0-9_]+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m))
		.replace(/\*\*/g, "")
		.trim();
}

async function responder(interaction, key, cfg, vars = {}, opts = {}) {
	const payload = montar(key, cfg, vars, { ...opts, interaction });
	try {
		if (interaction.deferred && !interaction.replied && interaction.ephemeral !== null && !opts.followUp) {
			const { flags, ...resto } = payload;
			return await interaction.editReply(flags & V2 ? { ...resto, flags: V2 } : { ...resto, components: resto.components ?? [] });
		}
		if (interaction.deferred || interaction.replied) return await interaction.followUp(payload);
		return await interaction.reply(payload);
	} catch {
	}
}

function catalogo() {
	return Object.fromEntries(
		Object.entries(RESPOSTAS).map(([k, d]) => [
			k,
			{
				grupo: d.grupo,
				label: d.label,
				descricao: d.descricao ?? null,
				padrao: d.padrao,
				imagem: d.imagem ?? null,
				soTexto: !!d.soTexto,
				placeholders: [...d.vars, ...SEMPRE].map(([chave, descricao, exemplo]) => ({ chave, descricao, exemplo })),
			},
		])
	);
}

module.exports = { RESPOSTAS, montar, responder, normalizar, catalogo, textoSimples };
