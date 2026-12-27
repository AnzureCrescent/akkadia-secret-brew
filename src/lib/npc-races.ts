/**
 * Turns an NPC into a drow, an orc, a half-dragon… The races are in src/content/dnd/npc-races.yaml.
 * Every number moves by how much its ability modifier moved, so whatever else is in it (a trained skill's double
 * proficiency, a poison's own DC) stays as the stat block has it. Runs in the browser.
 */
import { modifier, signed, type Block, type Entry } from './statblock-html';

export const KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type Key = (typeof KEYS)[number];
export const FULL: Record<Key, string> = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

export interface Race {
	name: string;
	as?: string;
	type?: 'undead';
	scores: Partial<Record<Key, number>>;
	choose?: { add: number; from: Key[] };
	size?: string;
	speed?: string;
	natural?: number;
	senses: Record<string, number>;
	senses_text?: string;
	languages: string[];
	languages_text?: string;
	resist: string[];
	immune: string[];
	vulnerable: string[];
	condition_immune: string[];
	skills: string[];
	pick_skills?: number;
	ancestry: boolean;
	traits: Entry[];
	actions: Entry[];
}
export interface Choice {
	race?: string;
	/** The score picked, for a race with "choose". */
	plus?: Key;
	/** A dragonborn's dragon color. */
	ancestry?: string;
	/** A half-elf's skills. */
	skills?: string[];
	/** A half-dragon's color. */
	half?: string;
}

export const SKILLS: Record<string, Key> = {
	Acrobatics: 'dex', 'Animal Handling': 'wis', Arcana: 'int', Athletics: 'str', Deception: 'cha', History: 'int', Insight: 'wis', Intimidation: 'cha', Investigation: 'int',
	Medicine: 'wis', Nature: 'int', Perception: 'wis', Performance: 'cha', Persuasion: 'cha', Religion: 'int', 'Sleight of Hand': 'dex', Stealth: 'dex', Survival: 'wis',
};
/** Each dragon color's damage, and a dragonborn's area and save. */
const LINE = '30-foot line that is 5 feet wide';
const CONE = '15-foot cone';
export const DRAGONS: Record<string, { damage: string; area: string; save: string }> = {
	Black: { damage: 'acid', area: LINE, save: 'Dexterity' },
	Blue: { damage: 'lightning', area: LINE, save: 'Dexterity' },
	Brass: { damage: 'fire', area: LINE, save: 'Dexterity' },
	Bronze: { damage: 'lightning', area: LINE, save: 'Dexterity' },
	Copper: { damage: 'acid', area: LINE, save: 'Dexterity' },
	Gold: { damage: 'fire', area: CONE, save: 'Dexterity' },
	Green: { damage: 'poison', area: CONE, save: 'Constitution' },
	Red: { damage: 'fire', area: CONE, save: 'Dexterity' },
	Silver: { damage: 'cold', area: CONE, save: 'Constitution' },
	White: { damage: 'cold', area: CONE, save: 'Constitution' },
};
/** The template's lowest challenge for a creature that is Large or smaller. */
export const HALF_DRAGON_FROM = 2;

const FINESSE = /^(dagger|shortsword|scimitar|rapier|whip)\b/i;
const MEDIUM = /hide|chain shirt|scale mail|breastplate|half plate/;
const HEAVY = /ring mail|chain mail|splint|plate/;
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

export const challengeOf = (b: Block) => (b.challenge.includes('/') ? 1 / Number(b.challenge.split('/')[1]) : Number(b.challenge));
export const proficiency = (b: Block) => 2 + Math.floor((Math.max(challengeOf(b), 1) - 1) / 4);
const num = (s: string) => Number(s.replace('−', '-'));
/** "4 (1d4 + 2)"; a hit always deals at least 1. */
const roll = (dice: string, mod: number) => {
	const [n, d] = dice.split('d').map(Number);
	return `${Math.max(1, Math.floor((n * (d + 1)) / 2) + mod)} (${dice}${mod ? ` ${mod < 0 ? '−' : '+'} ${Math.abs(mod)}` : ''})`;
};
const add = (old: string | undefined, more: string[]) => {
	const extra = more.filter((m) => !(old ?? '').split(/[,;] ?/).includes(m));
	if (!extra.length) return old;
	if (!old) return extra.join(', ');
	// "damage from spells; nonmagical bludgeoning…" keeps its own parts together.
	return old.includes(';') ? `${extra.join(', ')}; ${old}` : `${old}, ${extra.join(', ')}`;
};
const addEntries = (old: Entry[] | undefined, more: Entry[]) => {
	const have = new Set((old ?? []).map((e) => e.name));
	const list = [...more.filter((e) => !have.has(e.name)), ...(old ?? [])];
	return list.length ? list : undefined;
};
/** Puts a sense in, or the longer range of the two when it's already there. */
function sense(senses: string, name: string, feet: number) {
	const at = new RegExp(`${name} (\\d+) ft\\.`).exec(senses);
	if (at) return Number(at[1]) >= feet ? senses : senses.replace(at[0], `${name} ${feet} ft.`);
	return `${name} ${feet} ft., ${senses}`;
}

export function applyChoice(npc: Block, choice: Choice, races: Race[], breaths: Record<string, Entry>): Block {
	const race = races.find((r) => r.name === choice.race);
	const half = choice.half && challengeOf(npc) >= HALF_DRAGON_FROM && DRAGONS[choice.half] ? choice.half : undefined;
	if (!race && !half) return npc;
	const b: Block = structuredClone(npc);
	const who = npc.name.split(' ').pop()!.toLowerCase();
	const prof = proficiency(npc);

	if (race) {
		const changes = { ...race.scores };
		if (race.choose) {
			const key = race.choose.from.includes(choice.plus!) ? choice.plus! : race.choose.from[0];
			changes[key] = (changes[key] ?? 0) + race.choose.add;
		}
		b.scores = npc.scores.map((s, i) => Math.max(1, s + (changes[KEYS[i]] ?? 0)));
		const before = (k: Key) => modifier(npc.scores[KEYS.indexOf(k)]);
		const now = (k: Key) => modifier(b.scores[KEYS.indexOf(k)]);
		const moved = (k: Key) => now(k) - before(k);

		b.name = `${race.name} ${npc.name}`;
		b.type = npc.type.replace(/^\w+/, (size) => race.size ?? size).replace(/humanoid( \([^)]*\))?/, race.type ?? `humanoid (${race.as ?? race.name.toLowerCase()})`);
		b.speed = race.speed ?? npc.speed;

		// Armor Class: the armor worn, with the new Dexterity, or natural armor when that's better.
		const [, first, note = ''] = /^(\d+)(?: \((.*)\))?$/.exec(npc.ac)!;
		const spell = /^(\d+) with (\*.+\*)$/.exec(note);
		const worn = spell ? '' : note;
		const cap = (dex: number) => (MEDIUM.test(worn) ? Math.min(dex, 2) : HEAVY.test(worn) ? 0 : dex);
		let ac = Number(first) + cap(now('dex')) - cap(before('dex'));
		let from = worn;
		if (race.natural) {
			const shield = /shield/.test(worn);
			const natural = 10 + race.natural + now('dex') + (shield ? 2 : 0);
			if (natural > ac) [ac, from] = [natural, `natural armor${shield ? ', shield' : ''}`];
		}
		const notes = from ? [from] : [];
		if (spell) {
			const other = Number(spell[1]) + (/barkskin/.test(spell[2]) ? 0 : moved('dex'));
			if (other > ac) notes.push(`${other} with ${spell[2]}`);
		}
		b.ac = `${ac}${notes.length ? ` (${notes.join('; ')})` : ''}`;

		// Hit points: a Small creature's Hit Dice are d6s.
		const [, n, die] = /\((\d+)d(\d+)/.exec(npc.hp)!;
		const size = race.size === 'Small' ? 6 : Number(die);
		const con = Number(n) * now('con');
		const total = Math.max(1, Math.floor((Number(n) * (size + 1)) / 2) + con);
		b.hp = `${total} (${n}d${size}${con ? ` ${con < 0 ? '−' : '+'} ${Math.abs(con)}` : ''})`;

		b.saves = npc.saves?.replace(/(Str|Dex|Con|Int|Wis|Cha) ([+−]\d+)/g, (_, k: string, v: string) => `${k} ${signed(num(v) + moved(k.toLowerCase() as Key))}`);

		// Skills it has move with their ability; new ones get the proficiency bonus.
		const skills = new Map<string, number>();
		for (const [, name, v] of (npc.skills ?? '').matchAll(/([A-Z][A-Za-z ]+?) ([+−]\d+)/g)) skills.set(name, num(v) + moved(SKILLS[name]));
		const picked = race.pick_skills ? (choice.skills ?? []).slice(0, race.pick_skills) : [];
		let trained = 0;
		for (const name of [...race.skills, ...picked]) {
			if (!SKILLS[name] || skills.has(name)) continue;
			skills.set(name, prof + now(SKILLS[name]));
			if (name === 'Perception') trained = prof;
		}
		b.skills = [...skills].sort(([x], [y]) => x.localeCompare(y)).map(([k, v]) => `${k} ${signed(v)}`).join(', ') || undefined;

		b.senses = npc.senses.replace(/passive Perception (\d+)/, (_, v) => `passive Perception ${Number(v) + moved('wis') + trained}`);
		for (const [name, feet] of Object.entries(race.senses)) b.senses = sense(b.senses, name, feet);
		if (race.senses_text) b.senses = `${race.senses_text}, ${b.senses}`;

		// "any two languages" is filled with the race's languages first.
		if (race.languages_text) b.languages = race.languages_text;
		else if (race.languages.length) {
			const any = /(?: plus )?any (\w+) languages?(?: \(usually Common\))?/.exec(npc.languages);
			const own = any ? npc.languages.replace(any[0], '') : npc.languages;
			const left = any ? Math.max(0, WORDS.indexOf(any[1]) - race.languages.length) : 0;
			b.languages = [own, ...race.languages].filter(Boolean).join(', ') + (left ? ` plus any ${left === 1 ? 'one language' : `${WORDS[left]} languages`}` : '');
		}

		for (const k of ['resist', 'immune', 'vulnerable', 'condition_immune'] as const) b[k] = add(npc[k], race[k]);
		const dragon = race.ancestry ? DRAGONS[choice.ancestry ?? ''] ?? DRAGONS.Black : undefined;
		if (dragon) b.resist = add(b.resist, [dragon.damage]);
		// Immunity makes a resistance to the same damage pointless.
		if (b.immune && b.resist) {
			const immune = b.immune.split(', ');
			if (!b.resist.includes(';')) b.resist = b.resist.split(', ').filter((r) => !immune.includes(r)).join(', ') || undefined;
		}

		// What the NPC can do, with the new modifiers.
		const spells = (t: string) =>
			t.replace(/(ability is (\w+) \(spell save DC )(\d+)((?:, )([+−]\d+)( to hit))?/g, (_, lead, ability: string, dc, attack, hit, tail) => {
				const d = moved(ability.slice(0, 3).toLowerCase() as Key);
				return `${lead}${Number(dc) + d}${attack ? `, ${signed(num(hit) + d)}${tail}` : ''}`;
			});
		const casting = npc.traits?.map((t) => /ability is (\w+) \(spell save/.exec(t.text)?.[1]).find(Boolean);
		const attack = (e: Entry): Entry => {
			const kind = /^\*(Melee or Ranged|Melee|Ranged) Weapon Attack:\* ([+−]\d+) to hit/.exec(e.text);
			if (!kind) return e;
			const used: Key = kind[1] === 'Ranged' ? 'dex' : FINESSE.test(e.name) && before('dex') > before('str') ? 'dex' : 'str';
			const best = FINESSE.test(e.name) ? Math.max(now('str'), now('dex')) : now(used);
			const d = best - before(used);
			const byWis = casting ? moved(casting.slice(0, 3).toLowerCase() as Key) : 0;
			let text = e.text
				.replace(kind[2], signed(num(kind[2]) + d))
				.replace(/([+−]\d+)( to hit with \*shillelagh\*)/, (_, v, rest) => signed(num(v) + byWis) + rest)
				// Damage that adds the modifier: every "6 (1d6 + 3)" right after Hit, "damage, or" and "damage or".
				.replace(/(\*Hit:\* |damage,? or |damage, |hands, or )(\d+) \((\d+d\d+)(?: ([+−]) (\d+))?\)(?=([^,.]*))/g, (_, lead, __, dice, sign, m = '0', rest: string) => {
					const old = sign === '−' ? -Number(m) : Number(m);
					return `${lead}${roll(dice, old + (/shillelagh/.test(rest) ? byWis : d))}`;
				});
			// A save DC that comes from the attack's ability (a shield bash) moves too; a poison's own DC doesn't.
			const dc = 8 + prof + before(used);
			text = text.replace(new RegExp(`DC ${dc}\\b`), `DC ${dc + d}`);
			return { ...e, text };
		};
		b.traits = npc.traits?.map((e) => ({ ...e, text: spells(e.text) }));
		b.actions = npc.actions?.map(attack);

		const fill = (e: Entry): Entry => ({
			name: e.name,
			text: e.text
				.split('\n')
				.flatMap((l) => {
					const gate = /^\{cr (\d+)\}/.exec(l);
					return gate ? (challengeOf(npc) >= Number(gate[1]) ? [l.slice(gate[0].length)] : []) : [l];
				})
				.join('\n')
				.replace(/\{(\w+)(?: ([^}]+))?\}/g, (whole, what: string, of = '') => {
					if (what === 'npc') return who;
					if (what === 'race') return race.name.toLowerCase();
					if (what === 'dc') return String(8 + prof + now(of));
					if (what === 'hit') return signed(prof + now(of));
					if (what === 'roll') return roll(of.split(' ')[0], now(of.split(' ')[1]));
					if (what === 'dice') {
						const steps = of.split('|').map((s: string) => (s.includes(':') ? s.split(':') : ['0', s]));
						return roll(steps.filter(([cr]: string[]) => challengeOf(npc) >= Number(cr)).pop()[1], 0);
					}
					return dragon?.[what as keyof typeof dragon] ?? whole;
				}),
		});
		b.traits = addEntries(b.traits, race.traits.map(fill));
		const own = race.actions.map(fill);
		if (own.length) b.actions = [...(b.actions ?? []), ...own];
	}

	if (half) {
		const { damage } = DRAGONS[half];
		b.name = `Half-${half} Dragon ${b.name}`;
		b.senses = sense(sense(b.senses, 'darkvision', 60), 'blindsight', 10);
		if (!b.immune?.split(', ').includes(damage)) b.resist = add(b.resist, [damage]);
		if (!/Draconic/.test(b.languages)) b.languages = /can’t speak|Mimicry/.test(b.languages) ? b.languages : / plus any /.test(b.languages) ? b.languages.replace(' plus any', ', Draconic plus any') : `${b.languages}, Draconic`;
		const breath = breaths[half];
		b.actions = [...(b.actions ?? []), { name: breath.name, text: breath.text.replace(/\b([Tt])he dragon\b/g, `$1he ${who}`) }];
	}
	return b;
}
