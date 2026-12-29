/** The DM-only side of the Night City map, from src/content/cyberpunk/night-city/. The city itself comes from Akkadia Brew. */
import { getCollection } from 'astro:content';
import { withBase } from './url';

/** The same as in Akkadia Brew's src/lib/cyberpunk/city.ts. */
const slug = (name: string) =>
	name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The Night Markets that move, and their spots (src/content/cyberpunk/night-city/markets.yaml). */
export const getMarkets = async () => (await getCollection('cityMarkets')).sort((a, b) => +a.id - +b.id).map((m) => m.data);

export async function getSecrets() {
	// A draft has no page on the site.
	const docs = new Set((await getCollection('docs')).filter((d) => !d.data.draft).map((d) => d.id));
	/** Its page on this site, if it has one: src/content/docs/cyberpunk/night-city/<kind>/<name>.mdx */
	const page = (name: string) => {
		const id = ['districts', 'gangs', 'places', 'people'].map((kind) => `cyberpunk/night-city/${kind}/${slug(name)}`).find((d) => docs.has(d));
		return id && withBase(`${id}/`);
	};
	const hidden = (await getCollection('cityHidden')).map((e) => e.data);
	const of = (type: string) => hidden.filter((h) => h.type === type).map(({ type, ...rest }) => ({ ...rest, page: page(rest.name) }));
	const notes = (await getCollection('citySecrets')).map((e) => ({ ...e.data, page: page(e.data.about) }));
	return { notes, markets: await getMarkets(), gangs: of('gang'), places: of('place'), people: of('person') };
}
