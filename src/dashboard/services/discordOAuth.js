const { env } = require("../../config/env");

const API = "https://discord.com/api/v10";

function buildAuthorizeUrl(state) {
	const params = new URLSearchParams({
		client_id: env.BOT_ID,
		response_type: "code",
		redirect_uri: env.DISCORD_REDIRECT_URI,
		scope: "identify",
		state,
		prompt: "none",
	});
	return `https://discord.com/oauth2/authorize?${params}`;
}

async function exchangeCode(code) {
	const res = await fetch(`${API}/oauth2/token`, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			client_id: env.BOT_ID,
			client_secret: env.CLIENT_SECRET,
			grant_type: "authorization_code",
			code,
			redirect_uri: env.DISCORD_REDIRECT_URI,
		}),
		signal: AbortSignal.timeout(10_000),
	});
	if (!res.ok) throw new Error(`token exchange falhou (${res.status})`);
	return res.json();
}

async function fetchCurrentUser(accessToken) {
	const res = await fetch(`${API}/users/@me`, {
		headers: { Authorization: `Bearer ${accessToken}` },
		signal: AbortSignal.timeout(10_000),
	});
	if (!res.ok) throw new Error(`users/@me falhou (${res.status})`);
	const u = await res.json();
	return { id: u.id, username: u.username, globalName: u.global_name, avatar: u.avatar };
}

async function revokeToken(accessToken) {
	await fetch(`${API}/oauth2/token/revoke`, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			client_id: env.BOT_ID,
			client_secret: env.CLIENT_SECRET,
			token: accessToken,
			token_type_hint: "access_token",
		}),
		signal: AbortSignal.timeout(5_000),
	}).catch(() => {});
}

module.exports = { buildAuthorizeUrl, exchangeCode, fetchCurrentUser, revokeToken };
