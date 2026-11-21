const crypto = require("node:crypto");
const { env } = require("../config/env");

const key = () => {
	if (!env.ENCRYPTION_KEY) {
		const err = new Error("Defina ENCRYPTION_KEY na env para salvar segredos pelo painel.");
		err.status = 400;
		throw err;
	}
	return crypto.createHash("sha256").update(env.ENCRYPTION_KEY).digest();
};

const canEncrypt = () => !!env.ENCRYPTION_KEY;

function encrypt(plain) {
	const iv = crypto.randomBytes(12);
	const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
	const data = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
	return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

function decrypt(payload) {
	if (!payload) return null;
	const [v, iv, tag, data] = String(payload).split(".");
	if (v !== "v1") return null;
	try {
		const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
		decipher.setAuthTag(Buffer.from(tag, "base64url"));
		return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
	} catch {
		return null;
	}
}

const mask = (s) => (s ? (s.length <= 10 ? "••••" : `${s.slice(0, 7)}…${s.slice(-4)}`) : null);

module.exports = { encrypt, decrypt, mask, canEncrypt };
