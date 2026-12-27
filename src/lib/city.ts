/** The DM-only side of the Night City map, from src/content/cyberpunk/night-city/. The city itself comes from Akkadia Brew. */
import { getCollection } from 'astro:content';

export async function getSecrets() {
	const hidden = (await getCollection('cityHidden')).map((e) => e.data);
	const of = (type: string) => hidden.filter((h) => h.type === type).map(({ type, ...rest }) => rest);
	return { notes: (await getCollection('citySecrets')).map((e) => e.data), gangs: of('gang'), places: of('place'), people: of('person') };
}
