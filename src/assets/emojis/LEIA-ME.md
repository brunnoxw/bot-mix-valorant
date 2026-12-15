# Emojis da aplicação

Arquivos aqui (`.png`, `.gif`, `.jpg`, `.webp`, até 256 KB, nome 2–32 caracteres `a-z0-9_`)
são enviados para os **emojis da aplicação** do bot no boot quando `ENVIAR_EMOJIS_APP=true`.

O nome do arquivo vira o nome do emoji: `vitoria.png` → `{emoji:vitoria}` / `getEmoji("vitoria")`.

- **Trocar um emoji:** substitua o arquivo e reinicie o bot. O sync compara com o hash salvo em
  `.sync.json` e, se mudou, apaga o emoji antigo no Discord e envia o novo.
- **Novo emoji:** coloque o arquivo aqui e, se for usado no código, adicione o nome em
  `EMOJIS_PADRAO` (fallback unicode) e `EMOJIS_INFO` (grupo/descrição do seletor) em `src/utils/cache.js`.
- Emojis enviados pelo painel também são salvos aqui (melhor esforço) e registrados no `.sync.json`.

Conjunto atual: estilo "Linha Valorant" (traço limpo, sem fundo, cantos vivos, vermelho #FF4655;
verde-água para Time B/Defesa; dourado/prata/bronze para ranks e coroa).
