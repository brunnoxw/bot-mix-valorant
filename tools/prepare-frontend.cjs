const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const frontend = path.join(root, "src", "dashboard", "frontend");
const buildId = path.join(frontend, ".next", "BUILD_ID");

if (process.env.SERVE_FRONTEND === "false" || process.env.SERVE_FRONTEND === "0") {
	console.log("[BUILD] Frontend externo; build do Next não necessário.");
	process.exit(0);
}

if (fs.existsSync(buildId) && process.env.FORCE_BUILD !== "true") {
	console.log("[BUILD] Build do Next encontrado, pulando.");
	process.exit(0);
}

console.log("[BUILD] Gerando build de produção do painel...");
execSync("npm run build", { cwd: root, stdio: "inherit", env: { ...process.env, NODE_ENV: "production" } });
