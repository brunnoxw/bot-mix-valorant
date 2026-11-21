const jwt = require("jsonwebtoken");
const { env } = require("../../config/env");

const SESSION_COOKIE = "painel_session";
const STATE_COOKIE = "painel_oauth_state";
const ISSUER = "bot-painel";
const AUDIENCE = "bot-painel-web";

const ttlToMs = (ttl) => {
	const n = Number.parseInt(ttl, 10);
	return n * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[ttl.slice(-1)];
};

function signSession(user) {
	return jwt.sign(
		{ username: user.username, globalName: user.globalName ?? null, avatar: user.avatar ?? null },
		env.JWT_SECRET,
		{
			subject: user.id,
			expiresIn: env.SESSION_TTL,
			issuer: ISSUER,
			audience: AUDIENCE,
			algorithm: "HS256",
		}
	);
}

function verifySession(token) {
	if (!token || typeof token !== "string" || token.length > 4096) return null;
	try {
		const p = jwt.verify(token, env.JWT_SECRET, {
			algorithms: ["HS256"],
			issuer: ISSUER,
			audience: AUDIENCE,
		});
		if (!/^\d{17,20}$/.test(p.sub)) return null;
		return { id: p.sub, username: p.username, globalName: p.globalName, avatar: p.avatar };
	} catch {
		return null;
	}
}

const baseCookie = {
	httpOnly: true,
	secure: env.isProd,
	sameSite: "lax",
	path: "/",
};

const sessionCookieOptions = () => ({ ...baseCookie, maxAge: ttlToMs(env.SESSION_TTL) });
const stateCookieOptions = () => ({ ...baseCookie, signed: true, maxAge: 10 * 60 * 1000, path: "/auth" });

module.exports = {
	SESSION_COOKIE,
	STATE_COOKIE,
	signSession,
	verifySession,
	baseCookie,
	sessionCookieOptions,
	stateCookieOptions,
};
