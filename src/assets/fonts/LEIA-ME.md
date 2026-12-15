# Fontes do canvas

Coloque aqui arquivos `.ttf`, `.otf` ou `.woff2` (ex.: Inter, Tungsten, DIN) e eles são
registrados automaticamente no `@napi-rs/canvas` ao iniciar o bot.

O nome da família usado no canvas é o nome do arquivo sem extensão
(ex.: `Inter-Bold.ttf` → `ctx.font = "32px Inter-Bold"`).

> Importante: containers Linux (Square Cloud) geralmente não têm fontes do sistema.
> Sem nenhuma fonte aqui, textos do canvas podem sair em branco.
