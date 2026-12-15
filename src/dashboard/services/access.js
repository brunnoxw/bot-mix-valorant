const { env } = require("../../config/env");
const AccessGroup = require("../../database/models/AccessGroup");
const { expandPermissions, allPermissions } = require("../config/permissions");

const TTL = 30_000;
const cache = new Map();
const OWNERS = new Set(env.OWNER_IDS);
const isOwner = (userId) => OWNERS.has(userId);

async function resolveAccess(userId) {
	const hit = cache.get(userId);
	if (hit && Date.now() - hit.at < TTL) return hit.access;
	let access;
	if (isOwner(userId)) {
		access = { isOwner: true, hasAccess: true, groups: [] };
	} else {
		const groups = await AccessGroup.find({ members: userId }).lean();
		access = {
			isOwner: false,
			hasAccess: groups.length > 0,
			groups: groups.map((g) => ({
				id: String(g._id),
				name: g.name,
				color: g.color,
				guildIds: g.guildIds ?? [],
				perms: expandPermissions(g.permissions),
			})),
		};
	}
	cache.set(userId, { access, at: Date.now() });
	return access;
}

function permsFor(access, guildId) {
	if (!access) return new Set();
	if (access.isOwner) return allPermissions();
	const set = new Set();
	for (const g of access.groups) {
		if (g.guildIds.length && !g.guildIds.includes(guildId)) continue;
		for (const p of g.perms) set.add(p);
	}
	return set;
}

const can = (access, guildId, modulo, perm) => !!access && (access.isOwner || permsFor(access, guildId).has(`${modulo}:${perm}`));

function invalidateAccess(userId) {
	if (userId) cache.delete(userId);
	else cache.clear();
}

module.exports = { resolveAccess, permsFor, can, invalidateAccess, isOwner };
