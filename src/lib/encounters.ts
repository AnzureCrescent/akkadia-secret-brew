/** The encounter lists of /cyberpunk/encounters/, from src/content/cyberpunk/encounters/ (subway.yaml's header explains them). */
import { getCollection } from 'astro:content';
import { getStatblocks } from './cp-statblocks';
import { slug } from './slug';

export { slug };

export async function getEncounters() {
	const lists = (await getCollection('cpEncounters')).map((e) => e.data).sort((a, b) => a.name.localeCompare(b.name));
	const stop = (why: string) => {
		throw new Error(`src/content/cyberpunk/encounters/: ${why}`);
	};
	const byName = new Map(lists.map((l) => [l.name, l]));
	if (new Set(lists.map((l) => slug(l.name))).size !== lists.length) stop('two lists have the same name.');
	const statblocks = await getStatblocks();
	const sheets = new Set(statblocks.flatMap((r) => [r.name, ...(r.people?.map((p) => p.name) ?? [])]));
	for (const p of statblocks.flatMap((r) => r.people ?? [])) if (p.roll && !byName.has(p.roll)) stop(`the sheet "${p.name}" rolls on "${p.roll}", and there's no list with that name.`);
	for (const list of lists)
		for (const e of list.entries) {
			const at = `"${e.name}" in "${list.name}"`;
			if (!e.text && !e.roll) stop(`${at} needs a text or a roll.`);
			if (e.roll && !byName.has(e.roll)) stop(`${at} rolls on "${e.roll}", and there's no list with that name.`);
			if (e.sheet && !sheets.has(e.sheet)) stop(`${at} has the sheet "${e.sheet}", which isn't on the Statblocks page.`);
		}
	// A list that ends up rolling on itself would never stop.
	const walk = (name: string, path: string[]) => {
		if (path.includes(name)) stop(`"${name}" ends up rolling on itself.`);
		for (const e of byName.get(name)!.entries) if (e.roll) walk(e.roll, [...path, name]);
	};
	const rolled = new Set(lists.flatMap((l) => l.entries.map((e) => e.roll)));
	for (const list of lists) {
		walk(list.name, []);
		if (!list.place && !rolled.has(list.name)) stop(`nothing rolls on "${list.name}". Give it place: true, or a roll: from another list.`);
	}
	return lists;
}
