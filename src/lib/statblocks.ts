/** Every creature's stat block, from the YAML files in src/content/dnd/statblocks/ (srd.yaml's header explains the fields). */
import { getCollection, type CollectionEntry } from 'astro:content';
import type { Block } from './statblock-html';
import type { Race } from './npc-races';
import { withBase } from './url';

type Raw = CollectionEntry<'dndStatblocks'>['data']['statblocks'][number];

export const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'];

/** Experience points by challenge rating. */
const XP: Record<string, number> = { '0': 10, '1/8': 25, '1/4': 50, '1/2': 100 };
[200, 450, 700, 1100, 1800, 2300, 2900, 3900, 5000, 5900, 7200, 8400, 10000, 11500, 13000, 15000, 18000, 20000, 22000, 25000, 33000, 41000, 50000, 62000, 75000, 90000, 105000, 120000, 135000, 155000].forEach((xp, i) => {
	XP[String(i + 1)] = xp;
});

/** "1/4" as 0.25, to sort and compare. */
export const crNumber = (cr: string) => (cr.includes('/') ? 1 / Number(cr.split('/')[1]) : Number(cr));

export interface Creature extends Raw {
	slug: string;
	href: string;
	source: string;
	srd: boolean;
	size: string;
	/** The type alone, for the filter: "fiend"; every swarm is a "swarm". */
	kind: string;
	cr: number;
	xpText: string;
	/** Can take a race and the half-dragon template: every stat block in the group "Nonplayer Characters". */
	npc: boolean;
}

export const slugify = (name: string) =>
	name.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

let cache: Promise<Creature[]> | undefined;
async function load(): Promise<Creature[]> {
	const seen = new Map<string, string>();
	const all = (await getCollection('dndStatblocks')).flatMap(({ data: { source, srd, statblocks } }) =>
		statblocks.map((s): Creature => {
			const slug = slugify(s.name);
			if (seen.has(slug)) throw new Error(`Statblocks: "${s.name}" is in ${seen.get(slug)} and again in ${source}. Give one of them another name.`);
			seen.set(slug, source);
			const [, size, rest] = /^(\w+) (.+)$/.exec(s.type) ?? [];
			if (!SIZES.includes(size)) throw new Error(`Statblocks: ${s.name}'s type has to start with a size (${SIZES.join(', ')}), as in "Large aberration, lawful evil".`);
			if (!(s.challenge in XP)) throw new Error(`Statblocks: ${s.name}'s challenge "${s.challenge}" isn't one. Use "0", "1/8", "1/4", "1/2" or "1" to "30".`);
			const kind = /^swarm\b/i.test(rest) ? 'swarm' : rest.split(/[ ,(]/)[0].toLowerCase();
			return { ...s, slug, href: withBase(`dnd/statblocks/${slug}/`), source, srd, size, kind, cr: crNumber(s.challenge), xpText: (s.xp ?? XP[s.challenge]).toLocaleString('en-US'), npc: s.group === 'Nonplayer Characters' };
		}),
	);
	return all.sort((a, b) => a.name.localeCompare(b.name, 'en'));
}
export const getCreatures = () => (import.meta.env.DEV ? load() : (cache ??= load()));

const COLORS = ['Black', 'Blue', 'Brass', 'Bronze', 'Copper', 'Gold', 'Green', 'Red', 'Silver', 'White'];

/** What the NPC picker needs besides the NPC: the races, and each wyrmling's breath for the half-dragons. */
export async function getTemplates() {
	const races = (await getCollection('npcRaces')).sort((a, b) => a.data.name.localeCompare(b.data.name, 'en')).map((r): Race => r.data);
	const all = await getCreatures();
	const breaths = Object.fromEntries(
		COLORS.map((color) => {
			const breath = all.find((c) => c.name === `${color} Dragon Wyrmling`)?.actions?.find((a) => /Breath/.test(a.name));
			if (!breath) throw new Error(`Statblocks: the half-dragons need the ${color} Dragon Wyrmling and its breath.`);
			return [color, breath];
		}),
	);
	return { races, breaths };
}

/** The part of a creature its stat block shows, for the picker. */
export const blockOf = ({ name, type, ac, hp, speed, scores, saves, skills, vulnerable, resist, immune, condition_immune, senses, languages, challenge, xpText, traits, actions, reactions, legendary, legendary_intro }: Creature): Block => ({
	name, type, ac, hp, speed, scores, saves, skills, vulnerable, resist, immune, condition_immune, senses, languages, challenge, xpText, traits, actions, reactions, legendary, legendary_intro,
});
