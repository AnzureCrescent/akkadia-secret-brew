/** Every creature's stat block, from the YAML files in src/content/dnd/statblocks/ (srd.yaml's header explains the fields). */
import { getCollection, type CollectionEntry } from 'astro:content';
import { withBase } from './url';

type Raw = CollectionEntry<'dndStatblocks'>['data']['statblocks'][number];

export const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'];
export const ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];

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
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** *italic*, **bold** and ***both***; \* is a plain asterisk. */
export const inline = (s: string) =>
	escape(s)
		.replace(/\\\*/g, '&#42;')
		.replace(/\*\*\*(.+?)\*\*\*/g, '<em><strong>$1</strong></em>')
		.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
		.replace(/\*(.+?)\*/g, '<em>$1</em>');

/** A text's lines as paragraphs, spell lists ("- ") and tables ("| a | b |"). A name goes at the start of the first paragraph. */
export function blocks(text: string, name?: string): string {
	const lines = text.split('\n').filter((l) => l.trim());
	const out: string[] = [];
	const lead = name ? `<em><strong>${escape(name)}.</strong></em> ` : '';
	for (let i = 0; i < lines.length; ) {
		const mark = /^(- |\|)/.exec(lines[i])?.[1];
		if (!mark) {
			out.push(`<p>${i === 0 ? lead : ''}${inline(lines[i++])}</p>`);
			continue;
		}
		const run: string[] = [];
		while (i < lines.length && lines[i].startsWith(mark)) run.push(lines[i++]);
		if (mark === '- ') {
			out.push(`<ul class="ab-statblock__spells">${run.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`);
		} else {
			const cells = (l: string, tag: string) => `<tr>${l.split('|').slice(1, -1).map((c) => `<${tag}>${inline(c.trim())}</${tag}>`).join('')}</tr>`;
			out.push(`<table class="ab-statblock__table"><thead>${cells(run[0], 'th')}</thead><tbody>${run.slice(1).map((l) => cells(l, 'td')).join('')}</tbody></table>`);
		}
	}
	return out.join('');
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
			return { ...s, slug, href: withBase(`dnd/statblocks/${slug}/`), source, srd, size, kind, cr: crNumber(s.challenge), xpText: (s.xp ?? XP[s.challenge]).toLocaleString('en-US') };
		}),
	);
	return all.sort((a, b) => a.name.localeCompare(b.name, 'en'));
}
export const getCreatures = () => (import.meta.env.DEV ? load() : (cache ??= load()));
