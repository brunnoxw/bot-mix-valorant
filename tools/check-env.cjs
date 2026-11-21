const { env } = require("../src/config/env");
const { buildTlsOptions } = require("../src/database");

console.log("✔ Variáveis válidas.");
console.log(`  Ambiente:    ${env.NODE_ENV}`);
console.log(`  Painel:      ${env.PUBLIC_URL}`);
console.log(`  Redirect:    ${env.DISCORD_REDIRECT_URI}`);
console.log(`  Donos:       ${env.OWNER_IDS.length}`);
console.log(`  HenrikDev:   ${env.HENRIK_API_KEY ? "chave na env" : "sem chave na env (pode salvar no painel)"}`);
console.log(`  Criptografia: ${env.ENCRYPTION_KEY ? "ok" : "ENCRYPTION_KEY vazia (não dá para salvar segredos pelo painel)"}`);
const { mode, options } = buildTlsOptions();
console.log(`  Banco TLS:   ${mode}${options.tlsCAFile ? ` (CA: ${options.tlsCAFile})` : ""}`);
process.exit(0);
