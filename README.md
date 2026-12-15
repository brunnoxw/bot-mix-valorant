<div align="center">

# Bot Mix Valorant

**Bot de Discord para mix (personalizadas 5v5) de Valorant, com ranking por temporada, resultado automático e um painel web completo.**

![Node](https://img.shields.io/badge/Node-20%2B-0F1923?style=for-the-badge&logo=nodedotjs&logoColor=FF4655)
![discord.js](https://img.shields.io/badge/discord.js-14-0F1923?style=for-the-badge&logo=discord&logoColor=FF4655)
![Next.js](https://img.shields.io/badge/Next.js-16-0F1923?style=for-the-badge&logo=nextdotjs&logoColor=FF4655)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-0F1923?style=for-the-badge&logo=mongodb&logoColor=FF4655)
![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-0F1923?style=for-the-badge&logoColor=FF4655)

<img src=".github/assets/fila.jpg" alt="Fila do mix" width="820">

</div>

---

## O que ele faz

- **Fila de mix em um clique.** Jogador clica em *Participar* e cai no time com menos gente; o 1º de cada time vira capitão. Funciona de 2v2 a 5v5 (e 1v1 de teste só para o dono).
- **Veto ou votação de mapa**, calls de voz criadas e jogadores movidos sozinhos.
- **Resultado automático.** Ao clicar em *Finalizar*, o bot procura a personalizada na Riot (API da [HenrikDev](https://docs.henrikdev.xyz)), descobre o time vencedor, aplica os pontos e posta o placar com K/D/A, ACS e MVP. Só personalizadas no modo **Padrão** contam.
- **Pontos (ELO) por desempenho.** Soma zero, ponderado pelo ACS de cada um, bônus de MVP e de sequência, tudo configurável.
- **Temporadas** com classificação final congelada.
- **Conta Riot vinculada** com rank oficial, região real (BR/LATAM/NA) e card do jogo.
- **Imagens geradas no bot** (canvas): fila, entrada, veto, partida, resultado, ranking e perfil, cada uma em **6 estilos** (Clássico, E-sports, Vidro, Tático, Pôster e Limpo).
- **VIP**: background do perfil com card do jogo ou imagem própria (baixada com proteção anti-SSRF e reencodada).
- **Todas as mensagens editáveis** no painel, em texto ou Components V2, com placeholders e seletor de emojis.
- **48 emojis próprios** no estilo do bot, enviados automaticamente para a aplicação.

## Recursos e próximos passos

> **Legenda:** itens marcados já estão disponíveis. Os demais estão **em avaliação**, sem prazo ou compromisso de implementação.

### ✅ Já disponível

- [x] Mix de Valorant de 2v2 a 5v5.
- [x] Fila interativa pelo Discord.
- [x] Balanceamento de times por ELO e rank.
- [x] Sorteio de times e veto ou votação de mapas.
- [x] Criação de canais de voz e movimentação dos jogadores.
- [x] Vinculação de conta Riot e sincronização de rank.
- [x] Busca do resultado da partida ao finalizar o mix.
- [x] Pontuação por desempenho, MVP e sequência de vitórias.
- [x] Ranking, estatísticas e histórico de partidas.
- [x] Temporadas com classificação final salva.
- [x] Painel web com login pelo Discord e permissões.
- [x] Administração de jogadores, partidas e servidores.
- [x] Personalização de mensagens, emojis e imagens.
- [x] Seis estilos visuais e personalização de perfil VIP.
- [x] Registro de ações administrativas.

### 🛠️ Melhorias em avaliação

Melhorias que aproveitam a estrutura atual, sem depender da integração com outro jogo:

- [ ] **Confirmação de presença:** botão “Estou pronto” antes de iniciar.
- [ ] **Lista de reservas:** preencher vagas quando alguém desistir.
- [ ] **Punições temporárias:** bloquear a fila por abandono, com revisão da staff.
- [ ] **Mix agendado:** inscrições antecipadas e lembretes no Discord.
- [ ] **Preferências de função:** considerar duelista, controlador, iniciador e sentinela no balanceamento.
- [ ] **Cargos por classificação:** atualizar cargos conforme o ELO.
- [ ] **Conquistas e medalhas:** primeira vitória, sequência e marcos de partidas.
- [ ] **Exportação CSV:** baixar ranking e resultados pelo painel.
- [ ] **Contestação de resultado:** abrir uma solicitação para análise da staff.
- [ ] **Séries MD3 e MD5:** acompanhar vários mapas no mesmo confronto.

### 🏆 Expansões em avaliação

- [ ] Times fixos, com nome, capitão e elenco.
- [ ] Campeonatos com inscrições, chaveamento e resultados.
- [ ] Ranking por equipe, separado do ranking individual.
- [ ] Seleção de jogo no painel, com configurações e rankings independentes.

<details>
<summary><strong>🎮 Possíveis novos jogos</strong></summary>

A proposta inicial é oferecer **fila, equipes, canais de voz e resultado informado pela staff**. A automação dos resultados será avaliada separadamente, conforme a disponibilidade e as permissões das APIs de cada jogo.

- [ ] **Counter-Strike 2:** mix 5v5, veto e ranking próprio. A [API da FACEIT](https://docs.faceit.com/api/data/) pode fornecer dados de partidas realizadas na plataforma; não equivale a automatizar qualquer servidor privado.
- [ ] **League of Legends:** personalizadas 5v5, preferência de posição e ranking próprio. A [Tournament API da Riot](https://developer.riotgames.com/docs/lol) oferece códigos de lobby e retorno de resultados, dependendo do acesso necessário à API.
- [ ] **Rocket League:** filas 2v2 e 3v3, equipes e resultado manual na primeira versão.
- [ ] **Overwatch 2:** filas por função, equipes e resultado manual na primeira versão.
- [ ] **Modo genérico:** cadastrar um jogo, definir tamanho dos times e registrar resultados sem depender de API externa.

</details>

**Ordem sugerida de evolução:** confirmação de presença → reservas → punições → agendamento → modo genérico → primeiro jogo adicional.

## Galeria

Expanda um estilo para ver todas as 7 imagens: fila, entrada, veto, partida, resultado, ranking e perfil.

<details open>
<summary><strong>Tático</strong></summary>

<div align="center">
<img src=".github/assets/fila.jpg" alt="Fila do mix — Tático" width="820">
<img src=".github/assets/resultado.jpg" alt="Resultado — Tático" width="49%"> <img src=".github/assets/ranking.jpg" alt="Ranking — Tático" width="49%">
<img src=".github/assets/partida.jpg" alt="Partida — Tático" width="49%"> <img src=".github/assets/perfil.jpg" alt="Perfil — Tático" width="49%">
<img src=".github/assets/entrada.jpg" alt="Entrada na fila — Tático" width="49%"> <img src=".github/assets/veto.jpg" alt="Veto de mapas — Tático" width="49%">
</div>

</details>

<details>
<summary><strong>Clássico</strong></summary>

<div align="center">
<img src=".github/assets/classico/fila.jpg" alt="Fila do mix — Clássico" width="820">
<img src=".github/assets/classico/resultado.jpg" alt="Resultado — Clássico" width="49%"> <img src=".github/assets/classico/ranking.jpg" alt="Ranking — Clássico" width="49%">
<img src=".github/assets/classico/partida.jpg" alt="Partida — Clássico" width="49%"> <img src=".github/assets/classico/perfil.jpg" alt="Perfil — Clássico" width="49%">
<img src=".github/assets/classico/entrada.jpg" alt="Entrada na fila — Clássico" width="49%"> <img src=".github/assets/classico/veto.jpg" alt="Veto de mapas — Clássico" width="49%">
</div>

</details>

<details>
<summary><strong>E-sports</strong></summary>

<div align="center">
<img src=".github/assets/esports/fila.jpg" alt="Fila do mix — E-sports" width="820">
<img src=".github/assets/esports/resultado.jpg" alt="Resultado — E-sports" width="49%"> <img src=".github/assets/esports/ranking.jpg" alt="Ranking — E-sports" width="49%">
<img src=".github/assets/esports/partida.jpg" alt="Partida — E-sports" width="49%"> <img src=".github/assets/esports/perfil.jpg" alt="Perfil — E-sports" width="49%">
<img src=".github/assets/esports/entrada.jpg" alt="Entrada na fila — E-sports" width="49%"> <img src=".github/assets/esports/veto.jpg" alt="Veto de mapas — E-sports" width="49%">
</div>

</details>

<details>
<summary><strong>Vidro</strong></summary>

<div align="center">
<img src=".github/assets/vidro/fila.jpg" alt="Fila do mix — Vidro" width="820">
<img src=".github/assets/vidro/resultado.jpg" alt="Resultado — Vidro" width="49%"> <img src=".github/assets/vidro/ranking.jpg" alt="Ranking — Vidro" width="49%">
<img src=".github/assets/vidro/partida.jpg" alt="Partida — Vidro" width="49%"> <img src=".github/assets/vidro/perfil.jpg" alt="Perfil — Vidro" width="49%">
<img src=".github/assets/vidro/entrada.jpg" alt="Entrada na fila — Vidro" width="49%"> <img src=".github/assets/vidro/veto.jpg" alt="Veto de mapas — Vidro" width="49%">
</div>

</details>

<details>
<summary><strong>Pôster</strong></summary>

<div align="center">
<img src=".github/assets/poster/fila.jpg" alt="Fila do mix — Pôster" width="820">
<img src=".github/assets/poster/resultado.jpg" alt="Resultado — Pôster" width="49%"> <img src=".github/assets/poster/ranking.jpg" alt="Ranking — Pôster" width="49%">
<img src=".github/assets/poster/partida.jpg" alt="Partida — Pôster" width="49%"> <img src=".github/assets/poster/perfil.jpg" alt="Perfil — Pôster" width="49%">
<img src=".github/assets/poster/entrada.jpg" alt="Entrada na fila — Pôster" width="49%"> <img src=".github/assets/poster/veto.jpg" alt="Veto de mapas — Pôster" width="49%">
</div>

</details>

<details>
<summary><strong>Limpo</strong></summary>

<div align="center">
<img src=".github/assets/limpo/fila.jpg" alt="Fila do mix — Limpo" width="820">
<img src=".github/assets/limpo/resultado.jpg" alt="Resultado — Limpo" width="49%"> <img src=".github/assets/limpo/ranking.jpg" alt="Ranking — Limpo" width="49%">
<img src=".github/assets/limpo/partida.jpg" alt="Partida — Limpo" width="49%"> <img src=".github/assets/limpo/perfil.jpg" alt="Perfil — Limpo" width="49%">
<img src=".github/assets/limpo/entrada.jpg" alt="Entrada na fila — Limpo" width="49%"> <img src=".github/assets/limpo/veto.jpg" alt="Veto de mapas — Limpo" width="49%">
</div>

</details>

## Painel web

| Rota | Quem acessa | O que tem |
| --- | --- | --- |
| `/rank` | todo mundo | Ranking por temporada com filtro de servidor e de temporada. Cada servidor escolhe se é público ou privado. |
| `/perfil` | qualquer pessoa logada | Seus servidores, posição, estatísticas, agentes, últimas partidas e temporadas passadas. |
| `/dashboard` | staff (grupos de acesso) | Visão geral, jogadores, partidas, temporadas, mix ao vivo, mensagens, visual das imagens e configurações. |
| `/admin` | dono do bot | Servidores liberados (com expiração), grupos de acesso, VIPs, emojis, integrações e auditoria. |

Login com Discord (OAuth2). As permissões são checadas a cada requisição, por servidor.

## Stack

- **Bot:** Node 20+, discord.js 14 (Components V2), `@napi-rs/canvas`
- **Painel:** Express 5 + Next.js 16 (mesma porta), Tailwind 4, shadcn/ui
- **Banco:** MongoDB com Mongoose 9
- **Dados do Valorant:** API da HenrikDev + assets do valorant-api.com

## Como rodar

### 1. Discord Developer Portal

1. Crie uma aplicação em <https://discord.com/developers/applications> e adicione um bot.
2. Em **Bot**, copie o token. Não precisa de nenhuma *privileged intent*.
3. Em **OAuth2**, copie o *Client Secret* e adicione o redirect `PUBLIC_URL/auth/discord/callback`.
4. Convide o bot com os escopos `bot` e `applications.commands`.

### 2. Projeto

```bash
git clone <url-do-repositório>
cd botmixvalorant
npm install
cp .env.example .env.local
npm run gen:secret
npm run check:env
npm run build
npm run dev
```

Use `npm run gen:secret` para gerar `JWT_SECRET`, `COOKIE_SECRET` e `ENCRYPTION_KEY` (um valor diferente para cada).

### 3. Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `NODE_ENV` | sim | `development` ou `production` |
| `PORT` | sim | Porta do servidor HTTP (bot e API rodam no mesmo processo) |
| `PUBLIC_URL` | sim | URL pública do painel, sem barra no fim. Usada no OAuth2 e na checagem de origem |
| `SERVE_FRONTEND` | não | `true` (padrão) serve o Next no backend; use `false` quando o frontend estiver na Vercel |
| `TOKEN` | sim | Token do bot |
| `BOT_ID` | sim | ID da aplicação (também é o client_id do OAuth2) |
| `CLIENT_SECRET` | sim | Client Secret do OAuth2 |
| `OWNER_IDS` | sim | IDs do Discord dos donos, separados por vírgula (acesso total e painel admin) |
| `JWT_SECRET` / `COOKIE_SECRET` | sim | Segredos da sessão (mínimo 32 caracteres) |
| `SESSION_TTL` | não | Duração da sessão (`12h`, `7d`…) |
| `DISCORD_REDIRECT_URI` | não | Só se o callback for diferente de `PUBLIC_URL/auth/discord/callback` |
| `MONGODB_URI` | sim | Conexão do MongoDB |
| `DB_TLS` | não | `auto`, `true` ou `false` |
| `DB_TLS_CA_FILE` / `DB_TLS_CERT_KEY_FILE` | não | Certificado do banco (ex.: Square Cloud) em `src/database/certs/` |
| `HENRIK_API_KEY` | não | Chave da HenrikDev. Pode ser salva depois pelo painel admin |
| `ENCRYPTION_KEY` | não | Criptografa segredos salvos pelo painel (necessária para salvar a chave da HenrikDev por lá) |
| `ENVIAR_EMOJIS_APP` | não | `true` envia (e atualiza) os emojis de `src/assets/emojis` no boot |
| `MODO_VERBOSE` | não | Logs detalhados |

### Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Bot + painel com reload (nodemon) |
| `npm start` | Produção (gera o build Next se `SERVE_FRONTEND=true`) |
| `npm run build` | Build do painel (Next.js) |
| `npm run check:env` | Valida o `.env` sem subir o bot |
| `npm run lint` / `npm run check` | Biome |

### Square Cloud

Copie `squarecloud.app.example` para `squarecloud.app`, ajuste o subdomínio e cadastre as variáveis no painel da Square. Com `SERVE_FRONTEND=true` (padrão), `npm run square` gera o build do painel se necessário e inicia tudo num processo só.

### Netlify ou Vercel (frontend) + Square Cloud (backend)

Para hospedar separadamente:

1. No Netlify ou na Vercel, configure o frontend em `src/dashboard/frontend` e defina `BACKEND_URL` como a URL pública do backend na Square (somente a origem, sem caminho). Faça um novo deploy após definir a variável.
2. Na Square, defina `SERVE_FRONTEND=false` e `PUBLIC_URL` como a URL pública do frontend (ou seu domínio próprio). Assim, o bot inicia a API sem procurar o build `.next`.
3. No Discord Developer Portal, configure o redirect OAuth2 como `${PUBLIC_URL}/auth/discord/callback` (ou defina `DISCORD_REDIRECT_URI` com essa URL).

As rewrites encaminham `/api`, `/auth` e `/emojis-bot` ao backend. Isso mantém as chamadas e os cookies de sessão no domínio do frontend, sem exigir CORS entre o provedor do frontend e a Square.

## Comandos

| Comando | Quem vê | Descrição |
| --- | --- | --- |
| `/perfil valorant [jogador] [privado]` | o canal | Card de perfil (seu ou de outro jogador) |
| `/ranking valorant [ordem] [privado]` | o canal | Top 10 da temporada |
| `/valorant vincular` · `atualizar` · `desvincular` | só você | Conta Riot |
| `/valorant estilo` | só você | Layout do seu card (com prévia) |
| `/valorant painel` | só você | (Staff) Publica a fila do mix num canal |
| `/background set` · `imagem` · `remover` | só você | Fundo do perfil (VIP) |
| `/ping` | só você | Latência |

Com `privado: true`, o perfil e o ranking aparecem só para quem usou. Erros sempre aparecem só para quem usou.

## Estrutura

```
src/
├── index.js                 entrada (bot + painel)
├── eventos/  handlers/      eventos do Discord, comandos e emojis
├── modules/valorant/        o sistema de mix: comandos, canvas, serviços, modelos e rotas
├── dashboard/               Express (API, OAuth2, segurança) + frontend Next.js
├── database/                conexão e modelos globais
├── services/  utils/  jobs/ VIP, servidores, cache, download seguro de imagem, tarefas
└── assets/                  emojis e fontes
```

## Segurança

- Sessão em cookie httpOnly assinado (JWT) e checagem de origem nas rotas que alteram dados.
- Permissões resolvidas no servidor a cada requisição, por servidor e por módulo.
- Rate limit por rota e auditoria das ações do painel.
- Imagens de URL (VIP) baixadas com bloqueio de rede interna (anti-SSRF), limite de tamanho e reencode.
- Segredos salvos pelo painel ficam criptografados no banco.

Achou uma falha? Me chame no Discord (abaixo) em vez de abrir uma issue pública.

## Autor

Feito por **eaebb**.

<a href="https://discord.com/users/687022032726392839">
  <picture>
    <source media="(max-width: 640px)" srcset="https://api.nnbio.wtf/api/discord-card/687022032726392839?layout=compacto">
    <img alt="eaebb no Discord" src="https://api.nnbio.wtf/api/discord-card/687022032726392839" width="820">
  </picture>
</a>

## Licença

[MIT](LICENSE). Projeto independente, sem afiliação com a Riot Games. VALORANT e suas imagens são marcas e propriedade da Riot Games, Inc.
