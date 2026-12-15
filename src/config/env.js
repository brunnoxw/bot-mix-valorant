const fs = require("node:fs");
const path = require("node:path");
const { z } = require("zod");

const ROOT = path.join(__dirname, "..", "..");
const envLocal = path.join(ROOT, ".env.local");
const envProd = path.join(ROOT, ".env");

let envFile = null;
if (fs.existsSync(envLocal)) envFile = envLocal;
else if (fs.existsSync(envProd)) envFile = envProd;
if (envFile) require("dotenv").config({ path: envFile, quiet: true });

const snowflake = z.string().regex(/^\d{17,20}$/, "precisa ser um ID do Discord (snowflake)");
const bool = (def) =>
	z
		.enum(["true", "false", "1", "0", ""])
		.optional()
		.transform((v) => (v === undefined || v === "" ? def : v === "true" || v === "1"));
const optionalStr = z
	.string()
	.optional()
	.transform((v) => (v?.trim() ? v.trim() : undefined));

const schema = z
	.object({
		NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
		PORT: z.coerce.number().int().min(1).max(65535).default(3000),
		PUBLIC_URL: z
			.url("precisa ser uma URL (ex.: http://localhost:3000)")
			.transform((v) => v.replace(/\/+$/, "")),
		SERVE_FRONTEND: bool(true),

		TOKEN: z.string().min(50, "token do bot inválido"),
		BOT_ID: snowflake,
		CLIENT_SECRET: z.string().min(20, "client secret do OAuth2 inválido"),
		ENVIAR_EMOJIS_APP: bool(true),
		MODO_VERBOSE: bool(false),

		OWNER_IDS: z
			.string()
			.default("")
			.transform((v) =>
				v
					.split(/[,\s]+/)
					.map((s) => s.trim())
					.filter(Boolean)
			)
			.pipe(z.array(snowflake).min(1, "defina pelo menos um ID em OWNER_IDS")),
		DISCORD_REDIRECT_URI: optionalStr.pipe(z.url().optional()),
		JWT_SECRET: z.string().min(32, "use pelo menos 32 caracteres (npm run gen:secret)"),
		COOKIE_SECRET: z.string().min(32, "use pelo menos 32 caracteres (npm run gen:secret)"),
		SESSION_TTL: z
			.string()
			.regex(/^\d+[smhd]$/, "use o formato 12h, 7d, 30m...")
			.default("12h"),

		MONGODB_URI: z
			.string()
			.regex(/^mongodb(\+srv)?:\/\//, "precisa começar com mongodb:// ou mongodb+srv://"),
		DB_TLS: z.enum(["auto", "true", "false"]).default("auto"),
		DB_TLS_CA_FILE: z.string().default("src/database/certs/cert.pem"),
		DB_TLS_CERT_KEY_FILE: optionalStr,
		DB_TLS_ALLOW_INVALID: bool(false),

		HENRIK_API_KEY: optionalStr,
		ENCRYPTION_KEY: optionalStr.pipe(
			z.string().min(32, "use pelo menos 32 caracteres (npm run gen:secret)").optional()
		),
	})
	.superRefine((v, ctx) => {
		if (v.ENCRYPTION_KEY && [v.JWT_SECRET, v.COOKIE_SECRET].includes(v.ENCRYPTION_KEY)) {
			ctx.addIssue({ code: "custom", path: ["ENCRYPTION_KEY"], message: "use um valor próprio" });
		}
		if (v.JWT_SECRET === v.COOKIE_SECRET) {
			ctx.addIssue({
				code: "custom",
				path: ["COOKIE_SECRET"],
				message: "não reutilize o JWT_SECRET",
			});
		}
		if (v.NODE_ENV === "production" && v.DB_TLS_ALLOW_INVALID) {
			ctx.addIssue({
				code: "custom",
				path: ["DB_TLS_ALLOW_INVALID"],
				message: "não é permitido em produção",
			});
		}
		if (v.NODE_ENV === "production" && !v.PUBLIC_URL.startsWith("https://")) {
			ctx.addIssue({
				code: "custom",
				path: ["PUBLIC_URL"],
				message: "em produção o painel precisa de https:// (cookies Secure)",
			});
		}
	});

function loadEnv() {
	const parsed = schema.safeParse(process.env);
	if (!parsed.success) {
		console.error("\x1b[31m[ENV] Configuração inválida:\x1b[0m");
		for (const issue of parsed.error.issues) {
			const key = issue.path.join(".") || "(raiz)";
			const msg = /received undefined/.test(issue.message) ? "obrigatória (não definida)" : issue.message;
			console.error(`  • \x1b[33m${key}\x1b[0m: ${msg}`);
		}
		console.error(
			envFile
				? `  Arquivo carregado: ${path.relative(ROOT, envFile)}`
				: "  Nenhum .env/.env.local encontrado — copie o .env.example (na Square, use as variáveis do painel)."
		);
		process.exit(1);
	}
	const env = parsed.data;
	env.DISCORD_REDIRECT_URI ??= `${env.PUBLIC_URL}/auth/discord/callback`;
	env.isProd = env.NODE_ENV === "production";
	env.ROOT = ROOT;
	env.envFile = envFile ? path.relative(ROOT, envFile) : null;
	return Object.freeze(env);
}

module.exports = { env: loadEnv(), ROOT };
