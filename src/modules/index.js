const MODULES = [require("./valorant")];

const BY_SLUG = Object.fromEntries(MODULES.map((m) => [m.manifest.slug, m]));

const listModules = () => MODULES;
const getModule = (slug) => BY_SLUG[slug] ?? null;

function getModuleCatalog() {
	return MODULES.map(({ manifest }) => ({
		slug: manifest.slug,
		nome: manifest.nome,
		descricao: manifest.descricao,
		icone: manifest.icone,
		cor: manifest.cor,
		permissoes: manifest.permissoes,
	}));
}

module.exports = { listModules, getModule, getModuleCatalog };
