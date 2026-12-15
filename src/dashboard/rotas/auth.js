const crypto = require("node:crypto");
const { Router } = require("express");
const {
	SESSION_COOKIE,
	STATE_COOKIE,
	signSession,
	sessionCookieOptions,
	stateCookieOptions,
	baseCookie,
} = require("../config/jwt");
const oauth = require("../services/discordOAuth");
const { resolveAccess, invalidateAccess } = require("../services/access");
const { buildMe } = require("../services/me");
const { getBranding } = require("../../services/settings");
const { requireAuth } = require("../middlewares/auth");
const { limiters } = require("../middlewares/security");
const { audit } = require("../services/audit");
const { createLogger } = require("../../utils/logger");

const log = createLogger("AUTH");
const router = Router();

const destino = (access) => (access.isOwner ? "/admin" : access.hasAccess ? "/dashboard" : "/perfil");
const VOLTA_OK = /^\/(rank|perfil)(\/[\w-]{1,40})?$/;
const fail = (res, code) => res.redirect(`/?erro=${encodeURIComponent(code)}`);

function safeEqual(a, b) {
	const ba = Buffer.from(String(a ?? ""));
	const bb = Buffer.from(String(b ?? ""));
	return ba.length === bb.length && ba.length > 0 && crypto.timingSafeEqual(ba, bb);
}

router.get("/auth/discord", limiters.auth, (req, res) => {
	if (req.user) return res.redirect(destino(req.access));
	const state = crypto.randomBytes(32).toString("base64url");
	if (typeof req.query.volta === "string" && VOLTA_OK.test(req.query.volta)) {
		res.cookie("volta_login", req.query.volta, { ...baseCookie, signed: true, maxAge: 10 * 60_000 });
	}
	res.cookie(STATE_COOKIE, state, stateCookieOptions());
	res.redirect(oauth.buildAuthorizeUrl(state));
});

router.get("/auth/discord/callback", limiters.auth, async (req, res) => {
	const { code, state, error } = req.query;
	const expected = req.signedCookies?.[STATE_COOKIE];
	res.clearCookie(STATE_COOKIE, { ...baseCookie, path: "/auth", signed: true });

	if (error) return fail(res, "cancelado");
	if (typeof code !== "string" || typeof state !== "string" || !safeEqual(state, expected)) {
		return fail(res, "state_invalido");
	}

	let user;
	try {
		const token = await oauth.exchangeCode(code);
		user = await oauth.fetchCurrentUser(token.access_token);
		oauth.revokeToken(token.access_token);
	} catch (e) {
		log.error("Falha no OAuth2:", e.message);
		return fail(res, "falha_discord");
	}

	invalidateAccess(user.id);
	const access = await resolveAccess(user.id);

	res.cookie(SESSION_COOKIE, signSession(user), sessionCookieOptions());
	req.user = user;
	audit(req, "auth.login");
	log.ok(`${user.username} (${user.id}) entrou${access.isOwner ? " [dono]" : access.hasAccess ? " [staff]" : " [jogador]"}.`);
	const volta = req.signedCookies?.volta_login;
	res.clearCookie("volta_login", { ...baseCookie, signed: true });
	res.redirect(typeof volta === "string" && VOLTA_OK.test(volta) ? volta : destino(access));
});

router.post("/auth/logout", (req, res) => {
	if (req.user) audit(req, "auth.logout");
	res.clearCookie(SESSION_COOKIE, baseCookie);
	res.json({ ok: true });
});

router.get("/api/me", requireAuth, async (req, res) => {
	res.json(await buildMe(req));
});

router.get("/api/branding", async (_req, res) => {
	res.json(await getBranding());
});

module.exports = router;
