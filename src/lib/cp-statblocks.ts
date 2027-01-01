/**
 * Everything on /cyberpunk/statblocks/: the NPCs (npcs.yaml), the everyday people and their versions
 * (everyday-people.yaml), the book's enemies (enemies.yaml) and the NPCs' drones (npc-drones.yaml), all in src/content/cyberpunk/.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { slug } from './slug';

/** roll: a list of the Encounters page, for an enemy's tactics. */
export type Npc = Omit<CollectionEntry<'cpNpcs'>['data'], 'id'> & { roll?: string };
export type Drone = CollectionEntry<'cpNpcDrones'>['data'];
export interface Row {
	name: string;
	id: string;
	named: boolean;
	kind?: string;
	role: string;
	where?: string;
	hp: string;
	/** The sheets, a button each if there's more than one. */
	people?: Npc[];
	drone?: Drone;
	words: string;
}

const LAST = / (\d+)$/;
/** "Evasion 8; Stealth 6" as [["Evasion", 8], ["Stealth", 6]]. */
export const parseSkills = (s: string) =>
	s.split(/;\s*/).map((one): [string, number] => {
		const m = LAST.exec(one);
		if (!m) throw new Error(`"${one}" is a skill with no number after it.`);
		return [one.slice(0, m.index), Number(m[1])];
	});
export const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase();

export async function getStatblocks(): Promise<Row[]> {
	const stop = (why: string): never => {
		throw new Error(`Cyberpunk statblocks: ${why}`);
	};
	const hidden = new Map((await getCollection('cityHidden')).map((h) => h.data).filter((h) => h.type === 'person').map((h) => [h.name, h]));
	const line = (npcs: Npc[], extra: (string | undefined)[]) =>
		plain([...npcs.flatMap((n) => [n.name, n.level, n.role, ...parseSkills(n.skills).map(([s]) => s)]), ...extra].filter(Boolean).join(' '));
	/** "Solo, Tech" from "Solo (Combat Awareness 3), Tech 2". */
	const roles = (n: Npc) => (n.role ?? '').replace(/ \([^)]*\)| \d+/g, '') || '—';

	const rows: Row[] = [];
	for (const { data } of await getCollection('cpNpcs')) {
		const h = hidden.get(data.name);
		const where = data.where ?? (h && (h.place ?? h.gang));
		rows.push({ name: data.name, id: slug(data.name), named: data.named, kind: h?.kind, role: roles(data), where, hp: String(data.hp), people: [data], words: line([data], [h?.kind, where, h?.gang]) });
	}
	for (const { data } of await getCollection('cpEveryday')) {
		const { versions, about, combat, attacks, ...rest } = data;
		const base = (list: typeof attacks, n: number) => list.map((a) => ({ ...a, base: n }));
		const person: Npc = { ...rest, named: false, death: Number(rest.stats[7]), attacks: base(attacks, combat) };
		const people = [person, ...versions.map(({ without, skills, combat: c, attacks: a, ...v }): Npc => {
			const has = new Map(parseSkills(rest.skills));
			for (const s of without?.split(/;\s*/) ?? []) if (!has.delete(s)) stop(`"${v.name}" loses ${s}, and ${data.name} doesn't have it.`);
			if (skills) for (const [s, n] of parseSkills(skills)) has.set(s, n);
			const stats = v.stats ?? rest.stats;
			return {
				...person,
				...v,
				stats,
				death: Number(stats[7]),
				attacks: base(a ?? attacks, c ?? combat),
				skills: [...has].sort(([x], [y]) => x.localeCompare(y)).map(([s, n]) => `${s} ${n}`).join('; '),
			};
		})];
		rows.push({ name: data.name, id: slug(data.name), named: false, kind: about, role: roles(person), hp: String(data.hp), people, words: line(people, []) });
	}
	for (const { data } of await getCollection('cpEnemies')) {
		const people = data.sheets.map((s): Npc => ({ ...s, named: false }));
		const all = (list: string[]) => [...new Set(list)].join(', ');
		rows.push({ name: data.name, id: slug(data.name), named: false, kind: all(people.map((p) => p.level)), role: all(people.flatMap((p) => roles(p).split(', '))), hp: all(people.map((p) => String(p.hp))), people, words: line(people, [data.name]) });
	}
	for (const { data } of await getCollection('cpNpcDrones')) {
		const sdp = data.rows.map((r) => r.SDP).find((v) => v !== undefined) ?? stop(`${data.name} has no SDP.`);
		rows.push({ name: data.name, id: slug(data.name), named: data.named, role: 'Drone', where: data.where, hp: `${sdp} SDP`, drone: data, words: plain([data.name, 'drone', data.where, ...data.weapons.map((w) => w.name)].filter(Boolean).join(' ')) });
	}
	const seen = new Set<string>();
	// A row's own name can be one of its sheets' too, so each row counts it once.
	for (const id of rows.flatMap((r) => [...new Set([r.id, ...(r.people?.map((p) => slug(p.name)) ?? [])])])) {
		if (seen.has(id)) stop(`two of them are called "${id}".`);
		seen.add(id);
	}
	return rows.sort((a, b) => Number(b.named) - Number(a.named) || a.name.localeCompare(b.name, 'en', { numeric: true }));
}
