<div align="center">

# Bot Mix Valorant

**Bot de Discord para mix (personalizadas 5v5) de Valorant, com ranking por temporada, resultado automático e um painel web completo.**

![Node](https://img.shields.io/badge/Node-20%2B-0F1923?style=for-the-badge&logo=nodedotjs&logoColor=FF4655)
![discord.js](https://img.shields.io/badge/discord.js-14-0F1923?style=for-the-badge&logo=discord&logoColor=FF4655)
![Next.js](https://img.shields.io/badge/Next.js-16-0F1923?style=for-the-badge&logo=nextdotjs&logoColor=FF4655)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-0F1923?style=for-the-badge&logo=mongodb&logoColor=FF4655)
![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-0F1923?style=for-the-badge&logoColor=FF4655)

<img src=".github/assets/fila-esports.jpg" alt="Fila do mix" width="820">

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

## Galeria

<div align="center">
<img src=".github/assets/resultado-esports.jpg" alt="Resultado" width="49%"> <img src=".github/assets/ranking-classico.jpg" alt="Ranking" width="49%">
<img src=".github/assets/partida-tatico.jpg" alt="Partida" width="49%"> <img src=".github/assets/perfil-poster.jpg" alt="Perfil" width="49%">
<img src=".github/assets/entrada-classico.jpg" alt="Entrada na fila" width="49%"> <img src=".github/assets/veto-vidro.jpg" alt="Veto de mapas" width="49%">
</div>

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
| `PORT` | sim | Porta do painel (bot e painel rodam no mesmo processo) |
| `PUBLIC_URL` | sim | URL pública do painel, sem barra no fim. Usada no OAuth2 e na checagem de origem |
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
| `npm start` | Produção |
| `npm run build` | Build do painel (Next.js) |
| `npm run check:env` | Valida o `.env` sem subir o bot |
| `npm run lint` / `npm run check` | Biome |

### Square Cloud

Copie `squarecloud.app.example` para `squarecloud.app`, ajuste o subdomínio e cadastre as variáveis no painel da Square. O comando `npm run square` builda o painel se precisar e sobe tudo num processo só.

## Comandos

| Comando | Descrição |
| --- | --- |
| `/valorant painel` | Publica a fila do mix num canal |
| `/valorant vincular` · `desvincular` · `atualizar` | Conta Riot |
| `/valorant perfil` · `estilo` | Card de perfil e layout dele |
| `/valorant ranking` | Ranking da temporada |
| `/background set` · `imagem` · `remover` | Fundo do perfil (VIP) |
| `/ping` | Latência |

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

<a href="https://discord.com/users/1571753557617541184">
  <picture>
    <source media="(max-width: 640px)" srcset="https://nnbio.wtf/api/discord-card/1571753557617541184.svg?layout=compacto">
    <img alt="eaebb no Discord" src="https://nnbio.wtf/api/discord-card/1571753557617541184.svg" width="820">
  </picture>
</a>

## Licença

[MIT](LICENSE). Projeto independente, sem afiliação com a Riot Games. VALORANT e suas imagens são marcas e propriedade da Riot Games, Inc.
