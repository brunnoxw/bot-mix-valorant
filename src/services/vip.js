const { Vip, VipLog } = require("../database/models/Vip");

const TTL = 60_000;
let cache = null;

const ativoFiltro = () => ({ $or: [{ expiraEm: null }, { expiraEm: { $gt: new Date() } }] });

async function vipSet() {
	if (cache && Date.now() - cache.at < TTL) return cache.set;
	const docs = await Vip.find(ativoFiltro(), { userId: 1 }).lean();
	cache = { set: new Set(docs.map((d) => d.userId)), at: Date.now() };
	return cache.set;
}

const isVip = async (userId) => (await vipSet()).has(userId);
const invalidate = () => {
	cache = null;
};

async function conceder({ userId, dias, origem = "admin", por = null, motivo = "" }) {
	const atual = await Vip.findOne({ userId }).lean();
	const ativo = atual && (!atual.expiraEm || atual.expiraEm > new Date());
	let expiraEm = null;
	if (dias != null) {
		const base = ativo && atual.expiraEm ? atual.expiraEm.getTime() : Date.now();
		expiraEm = new Date(base + dias * 864e5);
	}
	const doc = await Vip.findOneAndUpdate(
		{ userId },
		{ $set: { expiraEm, origem, concedidoPor: por, motivo } },
		{ upsert: true, returnDocument: "after", lean: true, runValidators: true }
	);
	await VipLog.create({ userId, acao: ativo ? "renovar" : "conceder", origem, por, dias, expiraEm, motivo });
	invalidate();
	return doc;
}

async function remover({ userId, por = null, motivo = "" }) {
	const doc = await Vip.findOneAndDelete({ userId }).lean();
	if (!doc) return null;
	await VipLog.create({ userId, acao: "remover", origem: "admin", por, motivo });
	invalidate();
	return doc;
}

async function expirarVencidos() {
	const vencidos = await Vip.find({ expiraEm: { $ne: null, $lte: new Date() } }).lean();
	for (const v of vencidos) {
		await VipLog.create({ userId: v.userId, acao: "expirou", origem: "sistema", expiraEm: v.expiraEm });
		await Vip.deleteOne({ _id: v._id });
	}
	if (vencidos.length) invalidate();
	return vencidos.length;
}

module.exports = { isVip, vipSet, conceder, remover, expirarVencidos, invalidate };
